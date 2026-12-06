/**
 * Pure 3D hand landmark geometry & built-in sign recognition utilities.
 * Designed around MediaPipe's 21-point hand landmark topology:
 *  0: WRIST
 *  1-4: THUMB (CMC, MCP, IP, TIP)
 *  5-8: INDEX (MCP, PIP, DIP, TIP)
 *  9-12: MIDDLE (MCP, PIP, DIP, TIP)
 * 13-16: RING (MCP, PIP, DIP, TIP)
 * 17-20: PINKY (MCP, PIP, DIP, TIP)
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17]             // Palm arch
];

export function distance3D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  return Math.hypot(dx, dy, dz);
}

export function distance2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Translates landmarks so wrist (0) is origin and scales by palm size (0 -> 9).
 * Returns a flat 63-element array [x0, y0, z0, x1, y1, z1, ...].
 */
export function normalizeLandmarks(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const palmSize = Math.max(distance3D(wrist, middleMcp), 1e-4);

  const vec = new Array(63);
  for (let i = 0; i < 21; i++) {
    vec[i * 3] = (landmarks[i].x - wrist.x) / palmSize;
    vec[i * 3 + 1] = (landmarks[i].y - wrist.y) / palmSize;
    vec[i * 3 + 2] = ((landmarks[i].z || 0) - (wrist.z || 0)) / palmSize;
  }
  return vec;
}

export function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/**
 * Determines which fingers are extended using wrist-relative tip vs PIP distances.
 * Thumb uses tip-to-pinky-MCP vs IP-to-pinky-MCP for handedness-agnostic check.
 */
export function getFingerStates(landmarks) {
  if (!landmarks || landmarks.length < 21) {
    return { thumb: false, index: false, middle: false, ring: false, pinky: false };
  }

  const wrist = landmarks[0];
  const pinkyMcp = landmarks[17];

  const thumbExtended =
    distance2D(landmarks[4], pinkyMcp) > distance2D(landmarks[3], pinkyMcp) * 1.18 &&
    distance2D(landmarks[4], landmarks[2]) > distance2D(landmarks[3], landmarks[2]) * 1.05;

  const isFingerExtended = (mcpIdx, pipIdx, tipIdx) => {
    const tipToWrist = distance2D(landmarks[tipIdx], wrist);
    const pipToWrist = distance2D(landmarks[pipIdx], wrist);
    const mcpToWrist = distance2D(landmarks[mcpIdx], wrist);
    return tipToWrist > pipToWrist * 1.08 && pipToWrist > mcpToWrist * 0.95;
  };

  return {
    thumb: thumbExtended,
    index: isFingerExtended(5, 6, 8),
    middle: isFingerExtended(9, 10, 12),
    ring: isFingerExtended(13, 14, 16),
    pinky: isFingerExtended(17, 18, 20),
  };
}

/**
 * Rule-based geometric classifier for core ASL & universal signs.
 * Returns { label, confidence, source: 'built-in' } or null.
 */
export function classifyBuiltInSign(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;

  const f = getFingerStates(landmarks);
  const palmSize = Math.max(distance2D(landmarks[0], landmarks[9]), 1e-4);
  const pinchRatio = distance2D(landmarks[4], landmarks[8]) / palmSize;
  const thumbDy = landmarks[4].y - landmarks[2].y; // negative = pointing up in image coords

  // OK sign: thumb & index pinched, other 3 fingers extended
  if (pinchRatio < 0.36 && f.middle && f.ring && f.pinky) {
    return { label: 'OK', confidence: 0.93, source: 'built-in' };
  }

  // All 5 fingers open
  if (f.thumb && f.index && f.middle && f.ring && f.pinky) {
    return { label: 'HELLO', confidence: 0.92, source: 'built-in' };
  }

  // 4 fingers open, thumb tucked
  if (!f.thumb && f.index && f.middle && f.ring && f.pinky) {
    return { label: 'FOUR', confidence: 0.89, source: 'built-in' };
  }

  // I LOVE YOU: thumb + index + pinky
  if (f.thumb && f.index && !f.middle && !f.ring && f.pinky) {
    return { label: 'I LOVE YOU', confidence: 0.95, source: 'built-in' };
  }

  // CALL ME: thumb + pinky
  if (f.thumb && !f.index && !f.middle && !f.ring && f.pinky) {
    return { label: 'CALL ME', confidence: 0.91, source: 'built-in' };
  }

  // PEACE / V: index + middle
  if (!f.thumb && f.index && f.middle && !f.ring && !f.pinky) {
    return { label: 'PEACE', confidence: 0.93, source: 'built-in' };
  }

  // THREE / W: index + middle + ring
  if (!f.thumb && f.index && f.middle && f.ring && !f.pinky) {
    return { label: 'THREE', confidence: 0.9, source: 'built-in' };
  }

  // L / LETTER L: thumb + index
  if (f.thumb && f.index && !f.middle && !f.ring && !f.pinky) {
    return { label: 'LETTER L', confidence: 0.9, source: 'built-in' };
  }

  // POINT / YOU: only index
  if (!f.thumb && f.index && !f.middle && !f.ring && !f.pinky) {
    return { label: 'YOU', confidence: 0.91, source: 'built-in' };
  }

  // THUMBS UP / THUMBS DOWN: only thumb
  if (f.thumb && !f.index && !f.middle && !f.ring && !f.pinky) {
    if (thumbDy < -0.05) {
      return { label: 'GOOD', confidence: 0.94, source: 'built-in' };
    }
    if (thumbDy > 0.05) {
      return { label: 'BAD', confidence: 0.92, source: 'built-in' };
    }
  }

  // YES / FIST: all fingers curled
  if (!f.thumb && !f.index && !f.middle && !f.ring && !f.pinky) {
    return { label: 'YES', confidence: 0.86, source: 'built-in' };
  }

  return null;
}
