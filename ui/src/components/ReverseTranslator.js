import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Play, Square, Search, BookOpen } from 'lucide-react';
import { SIGN_DICTIONARY, textToSignSequence } from '../data/signDictionary';
import { isSttSupported, startSpeechRecognition } from '../utils/speech';
import HandDiagram from './HandDiagram';

export default function ReverseTranslator() {
  const [query, setQuery] = useState('HELLO GOOD PEACE');
  const [sequence, setSequence] = useState(() => textToSignSequence('HELLO GOOD PEACE'));
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [dictFilter, setDictFilter] = useState('');
  const [sttError, setSttError] = useState('');

  useEffect(() => {
    setSequence(textToSignSequence(query));
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!isPlaying || sequence.length === 0) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => {
        if (prev + 1 >= sequence.length) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [isPlaying, sequence]);

  const handleMic = () => {
    if (isListening) return;
    setSttError('');
    setIsListening(true);
    startSpeechRecognition({
      onResult: (transcript) => setQuery(transcript),
      onError: (err) => {
        setSttError(`Speech input error: ${err}`);
        setIsListening(false);
      },
      onEnd: () => setIsListening(false),
    });
  };

  const filteredDict = SIGN_DICTIONARY.filter(
    (item) =>
      item.word.toLowerCase().includes(dictFilter.toLowerCase()) ||
      item.category.toLowerCase().includes(dictFilter.toLowerCase())
  );

  const activeSign = sequence[activeIdx];

  return (
    <div className="reverse-grid">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h3>
              <Mic size={18} /> Speech &amp; Text to Sign
            </h3>
            <p className="panel-subtitle">
              Speak or type any phrase to preview a step-by-step visual sign sequence.
            </p>
          </div>
          {sequence.length > 0 && (
            <button
              className={`btn ${isPlaying ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Square size={15} /> : <Play size={15} />}
              {isPlaying ? 'Stop' : 'Play Sequence'}
            </button>
          )}
        </div>

        <div className="trainer-controls">
          <input
            type="text"
            className="text-input"
            placeholder="Type a sentence (e.g., HELLO I LOVE YOU)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {isSttSupported() && (
            <button
              className={`btn ${isListening ? 'btn-danger' : 'btn-secondary'}`}
              onClick={handleMic}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              {isListening ? 'Listening...' : 'Speak'}
            </button>
          )}
        </div>

        {sttError && <div className="status-line error-text">{sttError}</div>}

        {activeSign ? (
          <div className="spotlight-card">
            <HandDiagram fingers={activeSign.fingers} size={112} />
            <div className="spotlight-info">
              <div className="spotlight-badges">
                <span className="pill pill-accent">{activeSign.category}</span>
                <span className="pill">{activeSign.handshape}</span>
              </div>
              <h2>
                {activeSign.emoji} {activeSign.word}
              </h2>
              <p>{activeSign.instructions}</p>
            </div>
          </div>
        ) : (
          <div className="empty-state">Type or speak words above to generate sign cards.</div>
        )}

        {sequence.length > 0 && (
          <div className="sequence-strip">
            {sequence.map((item, idx) => (
              <button
                key={`${item.word}-${idx}`}
                className={`seq-pill ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => {
                  setActiveIdx(idx);
                  setIsPlaying(false);
                }}
              >
                <span>{item.emoji}</span> {item.word}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <h3>
            <BookOpen size={18} /> ASL &amp; Universal Sign Dictionary
          </h3>
          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              placeholder="Filter signs..."
              value={dictFilter}
              onChange={(e) => setDictFilter(e.target.value)}
            />
          </div>
        </div>

        <div className="dict-grid">
          {filteredDict.map((item) => (
            <div
              key={item.word}
              className="dict-card"
              onClick={() => setQuery(item.word)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setQuery(item.word)}
            >
              <div className="dict-card-top">
                <span className="dict-emoji">{item.emoji}</span>
                {item.detectable && <span className="live-tag">Live AI</span>}
              </div>
              <div className="dict-word">{item.word}</div>
              <div className="dict-shape">{item.handshape}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
