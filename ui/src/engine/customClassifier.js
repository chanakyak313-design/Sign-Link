import { normalizeLandmarks, euclideanDistance } from './landmarkMath';

const STORAGE_KEY = 'signlink_custom_gestures_v1';

/**
 * Loads saved custom gesture samples from localStorage.
 * Format: [{ label: string, vector: number[], createdAt: number }]
 */
export function loadCustomSamples() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSamples(samples) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(samples));
  } catch {
    // Ignore quota errors in restricted environments
  }
}

export function clearCustomSamples() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Groups samples by label with counts.
 */
export function summarizeCustomGestures(samples) {
  const counts = {};
  for (const s of samples) {
    counts[s.label] = (counts[s.label] || 0) + 1;
  }
  return Object.entries(counts).map(([label, count]) => ({ label, count }));
}

/**
 * Distance-weighted k-Nearest Neighbors classifier over normalized 63-D hand vectors.
 * Returns { label, confidence, source: 'custom' } or null if no confident match.
 */
export function predictCustomSign(landmarks, samples, k = 5, maxDistance = 2.4) {
  if (!samples || samples.length === 0) return null;
  const vec = normalizeLandmarks(landmarks);
  if (!vec) return null;

  const scored = samples
    .map((sample) => ({
      label: sample.label,
      dist: euclideanDistance(vec, sample.vector),
    }))
    .filter((item) => item.dist <= maxDistance)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, k);

  if (scored.length === 0) return null;

  const weights = {};
  let totalWeight = 0;
  for (const item of scored) {
    const w = 1 / (item.dist + 0.05);
    weights[item.label] = (weights[item.label] || 0) + w;
    totalWeight += w;
  }

  let bestLabel = null;
  let bestWeight = 0;
  for (const [label, w] of Object.entries(weights)) {
    if (w > bestWeight) {
      bestWeight = w;
      bestLabel = label;
    }
  }

  if (!bestLabel || totalWeight === 0) return null;

  const voteRatio = bestWeight / totalWeight;
  const closeness = Math.max(0, Math.min(1, 1 - scored[0].dist / maxDistance));
  const confidence = Number((0.55 * voteRatio + 0.45 * closeness).toFixed(2));

  if (confidence < 0.55) return null;

  return { label: bestLabel, confidence, source: 'custom' };
}
