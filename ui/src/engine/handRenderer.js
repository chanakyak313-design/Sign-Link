import { HAND_CONNECTIONS } from './landmarkMath';

/**
 * Renders 21-point hand landmarks and skeletal connections onto a canvas overlay.
 * Handles horizontal mirroring in JS so text annotations remain readable.
 */
export function drawHandOverlay(ctx, multiHandLandmarks, options = {}) {
  const {
    width,
    height,
    mirrored = true,
    activeLabel = null,
    dwellProgress = 0, // 0..1
    handednessList = [],
  } = options;

  ctx.clearRect(0, 0, width, height);
  if (!multiHandLandmarks || multiHandLandmarks.length === 0) return;

  const isCommitting = dwellProgress > 0.15;
  const strokeColor = isCommitting
    ? '#f59e0b'
    : activeLabel
    ? '#10b981'
    : '#38bdf8';
  const jointColor = isCommitting ? '#fde68a' : '#f8fafc';

  multiHandLandmarks.forEach((landmarks, handIdx) => {
    const mapX = (x) => (mirrored ? (1 - x) * width : x * width);
    const mapY = (y) => y * height;

    // Draw bone connections
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 10;

    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const a = landmarks[startIdx];
      const b = landmarks[endIdx];
      ctx.beginPath();
      ctx.moveTo(mapX(a.x), mapY(a.y));
      ctx.lineTo(mapX(b.x), mapY(b.y));
      ctx.stroke();
    }
    ctx.restore();

    // Draw joints
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      const cx = mapX(lm.x);
      const cy = mapY(lm.y);
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;

      ctx.beginPath();
      ctx.arc(cx, cy, isTip ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? strokeColor : jointColor;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
    }

    // Draw bounding pill near wrist
    const wrist = landmarks[0];
    const wx = Math.min(Math.max(mapX(wrist.x), 60), width - 60);
    const wy = Math.min(Math.max(mapY(wrist.y) + 28, 30), height - 16);
    const handedness = handednessList[handIdx] || '';
    const tag = activeLabel
      ? `${activeLabel}${handedness ? ` · ${handedness}` : ''}`
      : handedness || 'HAND TRACKED';

    ctx.font = '600 12px "Inter", "Segoe UI", sans-serif';
    const textWidth = ctx.measureText(tag).width;
    const padX = 10;
    const boxW = textWidth + padX * 2;
    const boxH = 24;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(wx - boxW / 2, wy - boxH / 2, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, wx, wy);
  });
}
