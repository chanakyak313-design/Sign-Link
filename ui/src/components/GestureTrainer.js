import React, { useRef, useState } from 'react';
import { Plus, Trash2, Download, Upload, Sparkles, Camera } from 'lucide-react';
import {
  summarizeCustomGestures,
} from '../engine/customClassifier';
import { normalizeLandmarks } from '../engine/landmarkMath';

export default function GestureTrainer({
  samples,
  onAddSamples,
  onDeleteLabel,
  onClearAll,
  onImportSamples,
  latestLandmarksRef,
  isCameraActive,
}) {
  const [labelInput, setLabelInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [isBursting, setIsBursting] = useState(false);
  const fileInputRef = useRef(null);

  const summary = summarizeCustomGestures(samples);

  const captureOne = () => {
    const cleanLabel = labelInput.trim().toUpperCase();
    if (!cleanLabel) {
      setStatusMsg('Enter a gesture name first (e.g., COFFEE, HELP).');
      return false;
    }
    const landmarks = latestLandmarksRef.current;
    if (!landmarks) {
      setStatusMsg('No hand detected in frame. Hold your hand clearly in front of the camera.');
      return false;
    }
    const vec = normalizeLandmarks(landmarks);
    if (!vec) return false;

    onAddSamples([{ label: cleanLabel, vector: vec, createdAt: Date.now() }]);
    setStatusMsg(`Captured sample for "${cleanLabel}".`);
    return true;
  };

  const captureBurst = () => {
    const cleanLabel = labelInput.trim().toUpperCase();
    if (!cleanLabel) {
      setStatusMsg('Enter a gesture name first.');
      return;
    }
    if (!isCameraActive) {
      setStatusMsg('Start AI Detection in the Live Translator or keep camera active first.');
      return;
    }

    setIsBursting(true);
    let captured = 0;
    const collected = [];
    const timer = setInterval(() => {
      const landmarks = latestLandmarksRef.current;
      if (landmarks) {
        const vec = normalizeLandmarks(landmarks);
        if (vec) {
          collected.push({ label: cleanLabel, vector: vec, createdAt: Date.now() });
          captured += 1;
          setStatusMsg(`Recording "${cleanLabel}"... (${captured}/12)`);
        }
      }
      if (collected.length >= 12) {
        clearInterval(timer);
        setIsBursting(false);
        onAddSamples(collected);
        setStatusMsg(`Saved 12 samples for "${cleanLabel}". It is now live in Translator!`);
      }
    }, 120);

    // Safety timeout after 4s
    setTimeout(() => {
      clearInterval(timer);
      setIsBursting((prev) => {
        if (prev && collected.length > 0) {
          onAddSamples(collected);
          setStatusMsg(`Saved ${collected.length} samples for "${cleanLabel}".`);
        } else if (prev) {
          setStatusMsg('Could not detect a hand during burst capture.');
        }
        return false;
      });
    }, 4000);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(samples, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sign-link-custom-gestures-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (Array.isArray(parsed)) {
          onImportSamples(parsed);
          setStatusMsg(`Imported ${parsed.length} gesture samples.`);
        }
      } catch {
        setStatusMsg('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="panel-card trainer-panel">
      <div className="panel-header">
        <div>
          <h3>
            <Sparkles size={18} /> Custom Gesture Studio (k-NN)
          </h3>
          <p className="panel-subtitle">
            Teach Sign-Link new signs in seconds using your live 21-point hand landmarks.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn-ghost" onClick={handleExport} disabled={samples.length === 0}>
            <Download size={15} /> Export
          </button>
          <button className="btn-ghost" onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} /> Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
        </div>
      </div>

      <div className="trainer-controls">
        <input
          type="text"
          className="text-input"
          placeholder="Gesture label (e.g., COFFEE, HELP, NAME)"
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
        />
        <button
          className="btn btn-secondary"
          onClick={captureOne}
          disabled={!isCameraActive || isBursting}
        >
          <Plus size={16} /> Capture 1
        </button>
        <button
          className="btn btn-primary"
          onClick={captureBurst}
          disabled={!isCameraActive || isBursting}
        >
          <Camera size={16} /> {isBursting ? 'Recording...' : 'Burst (12x)'}
        </button>
      </div>

      {!isCameraActive && (
        <div className="info-banner">
          Start AI Detection first so the camera can track your hand landmarks for training.
        </div>
      )}

      {statusMsg && <div className="status-line">{statusMsg}</div>}

      <div className="custom-list">
        <div className="list-header">
          <span>Trained Custom Signs ({summary.length})</span>
          {samples.length > 0 && (
            <button className="btn-link-danger" onClick={onClearAll}>
              Clear All
            </button>
          )}
        </div>

        {summary.length === 0 ? (
          <div className="empty-state">
            No custom signs yet. Enter a label above, hold a pose, and click{' '}
            <strong>Burst (12x)</strong>.
          </div>
        ) : (
          <div className="chip-grid">
            {summary.map((item) => (
              <div key={item.label} className="gesture-chip">
                <div>
                  <strong>{item.label}</strong>
                  <span className="sample-count">{item.count} samples</span>
                </div>
                <button
                  className="icon-btn-danger"
                  title={`Delete ${item.label}`}
                  onClick={() => onDeleteLabel(item.label)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
