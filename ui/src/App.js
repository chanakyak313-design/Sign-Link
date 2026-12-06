import React, { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import {
  Activity,
  Camera,
  Copy,
  Download,
  FlipHorizontal,
  Hand,
  History,
  MessageSquare,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getHandLandmarker } from './engine/handLandmarker';
import { classifyBuiltInSign } from './engine/landmarkMath';
import {
  clearCustomSamples,
  loadCustomSamples,
  predictCustomSign,
  saveCustomSamples,
} from './engine/customClassifier';
import { drawHandOverlay } from './engine/handRenderer';
import { speakText } from './utils/speech';
import GestureTrainer from './components/GestureTrainer';
import ReverseTranslator from './components/ReverseTranslator';
import './App.css';

export default function App() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);
  const latestLandmarksRef = useRef(null);

  // Dwell-to-commit state refs for 60fps loop
  const dwellRef = useRef({ label: null, startTime: 0, lastCommitTime: 0 });
  const fpsRef = useRef({ frames: 0, lastTick: performance.now() });

  const [activeTab, setActiveTab] = useState('translator'); // 'translator' | 'trainer' | 'reverse'
  const [modelState, setModelState] = useState('idle'); // 'idle' | 'loading' | 'running' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [mirrored, setMirrored] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [dwellMs, setDwellMs] = useState(850);

  // Live detection state
  const [currentSign, setCurrentSign] = useState(null); // { label, confidence, source, handedness }
  const [dwellProgress, setDwellProgress] = useState(0);
  const [metrics, setMetrics] = useState({ latencyMs: 0, fps: 0, hands: 0 });

  // Sentence & transcript state
  const [words, setWords] = useState([]);
  const [history, setHistory] = useState([]);
  const [copied, setCopied] = useState(false);

  // Custom trained gestures
  const [customSamples, setCustomSamples] = useState(() => loadCustomSamples());
  const customSamplesRef = useRef(customSamples);
  useEffect(() => {
    customSamplesRef.current = customSamples;
    saveCustomSamples(customSamples);
  }, [customSamples]);

  const commitWord = useCallback(
    (label, source = 'built-in') => {
      if (!label) return;
      setWords((prev) => [...prev, label]);
      setHistory((prev) => [
        { id: Date.now() + Math.random(), label, source, time: new Date().toLocaleTimeString() },
        ...prev.slice(0, 29),
      ]);
      if (autoSpeak) {
        speakText(label);
      }
    },
    [autoSpeak]
  );

  const stopDetection = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setModelState('idle');
    setCurrentSign(null);
    setDwellProgress(0);
    setMetrics({ latencyMs: 0, fps: 0, hands: 0 });
    latestLandmarksRef.current = null;
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, []);

  const runDetectionLoop = useCallback(
    (landmarker) => {
      const tick = () => {
        const video = webcamRef.current?.video;
        const canvas = canvasRef.current;

        if (video && canvas && video.readyState >= 2) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }

          const now = performance.now();
          if (video.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = video.currentTime;
            const t0 = performance.now();
            const result = landmarker.detectForVideo(video, now);
            const latencyMs = Math.round(performance.now() - t0);

            const landmarksList = result?.landmarks || [];
            const handednessList = (result?.handednesses || []).map(
              (h) => h?.[0]?.categoryName || ''
            );

            latestLandmarksRef.current = landmarksList[0] || null;

            let prediction = null;
            if (landmarksList.length > 0) {
              const primary = landmarksList[0];
              prediction =
                predictCustomSign(primary, customSamplesRef.current) ||
                classifyBuiltInSign(primary);
              if (prediction) {
                prediction.handedness = handednessList[0] || '';
              }
            }

            // Dwell-to-commit logic
            let progress = 0;
            if (prediction && prediction.label) {
              const d = dwellRef.current;
              const inCooldown = now - d.lastCommitTime < 750;
              if (!inCooldown) {
                if (d.label === prediction.label) {
                  progress = Math.min(1, (now - d.startTime) / dwellMs);
                  if (progress >= 1) {
                    commitWord(prediction.label, prediction.source);
                    d.lastCommitTime = now;
                    d.label = null;
                    progress = 0;
                  }
                } else {
                  d.label = prediction.label;
                  d.startTime = now;
                }
              }
            } else {
              dwellRef.current.label = null;
            }

            setCurrentSign(prediction);
            setDwellProgress(progress);

            const ctx = canvas.getContext('2d');
            drawHandOverlay(ctx, landmarksList, {
              width: canvas.width,
              height: canvas.height,
              mirrored,
              activeLabel: prediction?.label || null,
              dwellProgress: progress,
              handednessList,
            });

            // FPS counter
            fpsRef.current.frames += 1;
            if (now - fpsRef.current.lastTick >= 500) {
              const fps = Math.round(
                (fpsRef.current.frames * 1000) / (now - fpsRef.current.lastTick)
              );
              fpsRef.current = { frames: 0, lastTick: now };
              setMetrics({ latencyMs, fps, hands: landmarksList.length });
            } else {
              setMetrics((prev) => ({
                ...prev,
                latencyMs,
                hands: landmarksList.length,
              }));
            }
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [commitWord, dwellMs, mirrored]
  );

  const startDetection = async () => {
    setErrorMsg('');
    setModelState('loading');
    try {
      const landmarker = await getHandLandmarker();
      setModelState('running');
      runDetectionLoop(landmarker);
    } catch (err) {
      setModelState('error');
      setErrorMsg(
        err?.message ||
          'Failed to initialize MediaPipe HandLandmarker. Check network/camera permissions.'
      );
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Re-bind loop when dwellMs or mirrored changes while running
  useEffect(() => {
    if (modelState !== 'running') return;
    let active = true;
    getHandLandmarker().then((landmarker) => {
      if (!active) return;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      runDetectionLoop(landmarker);
    });
    return () => {
      active = false;
    };
  }, [dwellMs, mirrored, modelState, runDetectionLoop]);

  const sentence = words.join(' ');

  const handleCopy = () => {
    if (!sentence) return;
    navigator.clipboard?.writeText(sentence);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleExportTranscript = () => {
    const lines = [
      `Sign-Link Session Transcript (${new Date().toLocaleString()})`,
      `Sentence: ${sentence || '(empty)'}`,
      '',
      'Detected Events:',
      ...history.map((h) => `[${h.time}] ${h.label} (${h.source})`),
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sign-link-transcript-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showCamera = activeTab === 'translator' || activeTab === 'trainer';

  return (
    <div className="dashboard-container">
      <nav className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <Hand size={20} />
          </div>
          <div>
            <h1>Sign-Link</h1>
            <span className="brand-sub">AI Sign Language Studio</span>
          </div>
        </div>

        <div className="nav-tabs">
          <button
            className={`nav-tab ${activeTab === 'translator' ? 'active' : ''}`}
            onClick={() => setActiveTab('translator')}
          >
            <Camera size={16} /> Live Translator
          </button>
          <button
            className={`nav-tab ${activeTab === 'trainer' ? 'active' : ''}`}
            onClick={() => setActiveTab('trainer')}
          >
            <Sparkles size={16} /> Custom Trainer
            {customSamples.length > 0 && (
              <span className="tab-badge">{customSamples.length}</span>
            )}
          </button>
          <button
            className={`nav-tab ${activeTab === 'reverse' ? 'active' : ''}`}
            onClick={() => setActiveTab('reverse')}
          >
            <MessageSquare size={16} /> Speech to Sign
          </button>
        </div>

        <div className={`status-badge ${modelState}`}>
          <span className="status-dot" />
          {modelState === 'running'
            ? 'AI RUNNING'
            : modelState === 'loading'
            ? 'LOADING MODEL...'
            : modelState === 'error'
            ? 'MODEL ERROR'
            : 'AI STANDBY'}
        </div>
      </nav>

      <main className="main-content">
        {activeTab === 'reverse' ? (
          <ReverseTranslator />
        ) : (
          <div className="workspace">
            {/* Left: Camera + Skeleton Overlay */}
            <div className="camera-column">
              <div className="video-container">
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  mirrored={mirrored}
                  videoConstraints={{ facingMode: 'user', width: 1280, height: 720 }}
                  className="webcam-feed"
                />
                <canvas ref={canvasRef} className="landmark-canvas" />

                {/* Top-left live HUD */}
                <div className="video-hud-top">
                  <span className="hud-chip">
                    <Activity size={13} /> {metrics.fps} FPS · {metrics.latencyMs} ms
                  </span>
                  <span className="hud-chip">
                    Hands: {metrics.hands}/2
                  </span>
                </div>

                {/* Bottom dwell progress bar */}
                {modelState === 'running' && currentSign && (
                  <div className="video-hud-bottom">
                    <div className="hud-sign-row">
                      <span className="hud-sign-label">{currentSign.label}</span>
                      <span className="hud-sign-conf">
                        {Math.round(currentSign.confidence * 100)}% · {currentSign.source}
                      </span>
                    </div>
                    <div className="dwell-track">
                      <div
                        className="dwell-fill"
                        style={{ width: `${Math.round(dwellProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && <div className="error-banner">{errorMsg}</div>}

              <div className="controls-bar">
                {modelState === 'running' ? (
                  <button className="btn btn-danger" onClick={stopDetection}>
                    <Square size={16} /> Stop Detection
                  </button>
                ) : (
                  <button
                    className="btn btn-primary"
                    onClick={startDetection}
                    disabled={modelState === 'loading'}
                  >
                    <Play size={16} />{' '}
                    {modelState === 'loading' ? 'Loading MediaPipe...' : 'Start AI Detection'}
                  </button>
                )}

                <button
                  className={`btn btn-secondary ${mirrored ? 'is-on' : ''}`}
                  onClick={() => setMirrored((m) => !m)}
                  title="Toggle camera mirror"
                >
                  <FlipHorizontal size={16} /> Mirror
                </button>

                <button
                  className={`btn btn-secondary ${autoSpeak ? 'is-on' : ''}`}
                  onClick={() => setAutoSpeak((s) => !s)}
                  title="Auto-speak committed signs"
                >
                  {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  Auto-Speak
                </button>

                <label className="dwell-slider">
                  <span>Hold: {(dwellMs / 1000).toFixed(1)}s</span>
                  <input
                    type="range"
                    min="400"
                    max="1600"
                    step="150"
                    value={dwellMs}
                    onChange={(e) => setDwellMs(Number(e.target.value))}
                  />
                </label>
              </div>
            </div>

            {/* Right: Either Translator Output or Custom Trainer */}
            {showCamera && activeTab === 'trainer' ? (
              <GestureTrainer
                samples={customSamples}
                onAddSamples={(newSamples) =>
                  setCustomSamples((prev) => [...prev, ...newSamples])
                }
                onDeleteLabel={(label) =>
                  setCustomSamples((prev) => prev.filter((s) => s.label !== label))
                }
                onClearAll={() => {
                  clearCustomSamples();
                  setCustomSamples([]);
                }}
                onImportSamples={(imported) =>
                  setCustomSamples((prev) => [...prev, ...imported])
                }
                latestLandmarksRef={latestLandmarksRef}
                isCameraActive={modelState === 'running'}
              />
            ) : (
              <div className="output-column">
                {/* Live Detection Card */}
                <div className="panel-card">
                  <div className="panel-header-compact">
                    <h3>Live Sign Detection</h3>
                    {currentSign && (
                      <button
                        className="btn-ghost"
                        onClick={() => commitWord(currentSign.label, currentSign.source)}
                      >
                        <Plus size={14} /> Add Now
                      </button>
                    )}
                  </div>

                  <div className="live-sign-box">
                    {currentSign ? (
                      <>
                        <div className="live-word">{currentSign.label}</div>
                        <div className="live-meta">
                          <span>Confidence: {Math.round(currentSign.confidence * 100)}%</span>
                          <span>Source: {currentSign.source}</span>
                          {currentSign.handedness && <span>Hand: {currentSign.handedness}</span>}
                        </div>
                      </>
                    ) : (
                      <div className="live-placeholder">
                        {modelState === 'running'
                          ? 'Show a hand sign (HELLO, GOOD, PEACE, OK, I LOVE YOU, YES, YOU)...'
                          : 'Click "Start AI Detection" to begin real-time MediaPipe tracking.'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Sentence Builder */}
                <div className="panel-card">
                  <div className="panel-header-compact">
                    <h3>Sentence Builder</h3>
                    <div className="header-actions">
                      <button
                        className="btn-ghost"
                        onClick={() => speakText(sentence)}
                        disabled={!sentence}
                      >
                        <Volume2 size={14} /> Speak
                      </button>
                      <button
                        className="btn-ghost"
                        onClick={handleCopy}
                        disabled={!sentence}
                      >
                        <Copy size={14} /> {copied ? 'Copied!' : 'Copy'}
                      </button>
                      <button
                        className="btn-ghost"
                        onClick={handleExportTranscript}
                        disabled={words.length === 0 && history.length === 0}
                      >
                        <Download size={14} /> Export
                      </button>
                      <button
                        className="btn-ghost danger"
                        onClick={() => setWords([])}
                        disabled={words.length === 0}
                      >
                        <Trash2 size={14} /> Clear
                      </button>
                    </div>
                  </div>

                  <div className="sentence-box">
                    {words.length === 0 ? (
                      <span className="sentence-placeholder">
                        Hold any sign steady to auto-append words here...
                      </span>
                    ) : (
                      <div className="word-chips">
                        {words.map((w, idx) => (
                          <button
                            key={`${w}-${idx}`}
                            className="word-chip"
                            title="Click to remove word"
                            onClick={() =>
                              setWords((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            {w} ×
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* History & Telemetry */}
                <div className="panel-card">
                  <div className="panel-header-compact">
                    <h3>
                      <History size={15} /> Session Log
                    </h3>
                    <span className="telemetry-inline">
                      MediaPipe 21-pt + Custom k-NN
                    </span>
                  </div>
                  <div className="history-list">
                    {history.length === 0 ? (
                      <div className="empty-state">No signs committed yet this session.</div>
                    ) : (
                      history.slice(0, 6).map((item) => (
                        <div key={item.id} className="history-row">
                          <span className="history-word">{item.label}</span>
                          <span className="history-meta">
                            {item.source} · {item.time}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
