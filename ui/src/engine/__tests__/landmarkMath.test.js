import {
  classifyBuiltInSign,
  getFingerStates,
  normalizeLandmarks,
} from '../landmarkMath';
import { predictCustomSign } from '../customClassifier';

function makeBaseHand() {
  // 21 landmarks in normalized [0..1] image coords, wrist at (0.5, 0.8)
  const pts = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6, z: 0 }));
  pts[0] = { x: 0.5, y: 0.85, z: 0 }; // wrist
  pts[1] = { x: 0.42, y: 0.78, z: 0 };
  pts[2] = { x: 0.38, y: 0.72, z: 0 };
  pts[3] = { x: 0.36, y: 0.68, z: 0 };
  pts[4] = { x: 0.35, y: 0.65, z: 0 };

  pts[5] = { x: 0.44, y: 0.62, z: 0 }; // index MCP
  pts[6] = { x: 0.44, y: 0.55, z: 0 }; // PIP
  pts[7] = { x: 0.44, y: 0.5, z: 0 };
  pts[8] = { x: 0.44, y: 0.65, z: 0 }; // curled by default

  pts[9] = { x: 0.5, y: 0.6, z: 0 }; // middle MCP
  pts[10] = { x: 0.5, y: 0.53, z: 0 };
  pts[11] = { x: 0.5, y: 0.48, z: 0 };
  pts[12] = { x: 0.5, y: 0.65, z: 0 }; // curled

  pts[13] = { x: 0.56, y: 0.62, z: 0 }; // ring MCP
  pts[14] = { x: 0.56, y: 0.55, z: 0 };
  pts[15] = { x: 0.56, y: 0.5, z: 0 };
  pts[16] = { x: 0.56, y: 0.65, z: 0 }; // curled

  pts[17] = { x: 0.62, y: 0.65, z: 0 }; // pinky MCP
  pts[18] = { x: 0.62, y: 0.58, z: 0 };
  pts[19] = { x: 0.62, y: 0.54, z: 0 };
  pts[20] = { x: 0.62, y: 0.68, z: 0 }; // curled
  return pts;
}

describe('landmarkMath & classifiers', () => {
  test('normalizeLandmarks returns 63-element wrist-centered vector', () => {
    const hand = makeBaseHand();
    const vec = normalizeLandmarks(hand);
    expect(vec).toHaveLength(63);
    expect(vec[0]).toBeCloseTo(0);
    expect(vec[1]).toBeCloseTo(0);
    expect(vec[2]).toBeCloseTo(0);
  });

  test('classifyBuiltInSign detects HELLO when all 5 fingers are extended', () => {
    const hand = makeBaseHand();
    hand[4] = { x: 0.25, y: 0.62, z: 0 }; // thumb out
    hand[8] = { x: 0.44, y: 0.35, z: 0 }; // index up
    hand[12] = { x: 0.5, y: 0.32, z: 0 }; // middle up
    hand[16] = { x: 0.56, y: 0.35, z: 0 }; // ring up
    hand[20] = { x: 0.62, y: 0.4, z: 0 }; // pinky up

    const states = getFingerStates(hand);
    expect(states).toEqual({
      thumb: true,
      index: true,
      middle: true,
      ring: true,
      pinky: true,
    });
    expect(classifyBuiltInSign(hand)?.label).toBe('HELLO');
  });

  test('classifyBuiltInSign detects PEACE when index and middle are extended', () => {
    const hand = makeBaseHand();
    hand[4] = { x: 0.48, y: 0.68, z: 0 }; // thumb tucked
    hand[8] = { x: 0.42, y: 0.35, z: 0 }; // index up
    hand[12] = { x: 0.52, y: 0.33, z: 0 }; // middle up

    expect(classifyBuiltInSign(hand)?.label).toBe('PEACE');
  });

  test('classifyBuiltInSign detects I LOVE YOU (thumb + index + pinky)', () => {
    const hand = makeBaseHand();
    hand[4] = { x: 0.24, y: 0.6, z: 0 };
    hand[8] = { x: 0.44, y: 0.35, z: 0 };
    hand[20] = { x: 0.65, y: 0.4, z: 0 };

    expect(classifyBuiltInSign(hand)?.label).toBe('I LOVE YOU');
  });

  test('predictCustomSign matches trained sample vector', () => {
    const hand = makeBaseHand();
    hand[8] = { x: 0.44, y: 0.35, z: 0 };
    const vec = normalizeLandmarks(hand);

    const samples = [
      { label: 'WATER', vector: vec, createdAt: 1 },
      { label: 'WATER', vector: vec, createdAt: 2 },
    ];
    const pred = predictCustomSign(hand, samples);
    expect(pred).not.toBeNull();
    expect(pred.label).toBe('WATER');
    expect(pred.source).toBe('custom');
  });
});
