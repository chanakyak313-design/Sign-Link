# Sign-Link — Real-Time AI Sign Language Studio

**Sign-Link** is a client-side, zero-backend AI Sign Language Translation & Communication Studio built with **React**, **MediaPipe HandLandmarker**, **k-NN Custom Gesture Learning**, and the **Web Speech API**.

## Key Features

1. **Real-Time 21-Point Hand Tracking & Skeleton Overlay**
   - Uses `@mediapipe/tasks-vision` (`HandLandmarker`, up to 2 hands) running in-browser with GPU/CPU delegate fallback.
   - Renders live 21-point skeletal landmarks, handedness tags, FPS, and measured inference latency on a synced `<canvas>` overlay.

2. **Hybrid Sign Classifier (Built-In + Custom k-NN)**
   - **Built-In Geometric Classifier**: Instantly recognizes `HELLO`, `I LOVE YOU`, `PEACE`, `GOOD`, `BAD`, `OK`, `YES`, `YOU`, `CALL ME`, `THREE`, `FOUR`, and `LETTER L`.
   - **Custom Gesture Studio**: Record 1x or 12x burst landmark samples for your own custom signs, persisted in `localStorage` with JSON dataset export/import.

3. **Dwell-to-Commit Sentence Builder & Text-to-Speech**
   - Hold any sign steady (configurable 0.4s–1.6s dwell timer) to auto-commit words into an interactive sentence builder.
   - Auto-speak or on-demand **Text-to-Speech** via `window.speechSynthesis`, plus clipboard copy and `.txt` session transcript export.

4. **Speech & Text to Sign (Reverse Translation Studio)**
   - Speak using your microphone (`SpeechRecognition`) or type any phrase to generate a playable step-by-step visual sign sequence with hand posture diagrams and an ASL reference dictionary.

## Project Structure

```text
Sign-Link/
└── ui/
    ├── public/
    └── src/
        ├── App.js                        # Main Studio UI & MediaPipe rAF loop
        ├── App.css                       # Responsive dark-slate studio theme
        ├── components/
        │   ├── GestureTrainer.js         # Custom k-NN gesture recording & JSON I/O
        │   ├── ReverseTranslator.js      # Speech/Text-to-Sign & ASL dictionary
        │   └── HandDiagram.js            # SVG 5-finger posture visualizer
        ├── data/
        │   └── signDictionary.js         # Sign reference data & phrase tokenizer
        ├── engine/
        │   ├── handLandmarker.js         # MediaPipe WASM/GPU loader
        │   ├── landmarkMath.js           # 3D normalization & built-in classifier
        │   ├── customClassifier.js       # Distance-weighted k-NN classifier
        │   └── handRenderer.js           # Canvas skeleton & HUD renderer
        └── utils/
            └── speech.js                 # Web Speech TTS & STT wrappers
```

## Getting Started

```bash
cd ui
npm install
npm start
```

Run tests and production build:

```bash
npm test -- --watchAll=false
npm run build
```
