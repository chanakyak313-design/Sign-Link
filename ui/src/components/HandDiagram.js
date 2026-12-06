import React from 'react';

const FINGER_LABELS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

/**
 * Lightweight SVG hand posture visualizer driven by 5 finger states:
 * 'up' | 'curled' | 'side' | 'pinch'
 */
export default function HandDiagram({ fingers = ['up', 'up', 'up', 'up', 'up'], size = 96 }) {
  const heights = {
    up: [28, 42, 46, 42, 34],
    curled: [14, 16, 16, 16, 14],
    side: [24, 24, 24, 24, 24],
    pinch: [22, 24, 46, 42, 34],
  };

  const colors = {
    up: '#38bdf8',
    curled: '#475569',
    side: '#f59e0b',
    pinch: '#10b981',
  };

  const positions = [
    { x: 18, baseY: 68, angle: -28 },
    { x: 34, baseY: 54, angle: -6 },
    { x: 48, baseY: 50, angle: 0 },
    { x: 62, baseY: 52, angle: 6 },
    { x: 75, baseY: 58, angle: 14 },
  ];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-label="Hand posture diagram"
      className="hand-diagram-svg"
    >
      {/* Palm */}
      <rect
        x="26"
        y="50"
        width="48"
        height="34"
        rx="12"
        fill="#1e293b"
        stroke="#475569"
        strokeWidth="2"
      />
      {positions.map((pos, idx) => {
        const state = fingers[idx] || 'up';
        const len = heights[state][idx];
        const fill = colors[state] || '#38bdf8';
        return (
          <g
            key={FINGER_LABELS[idx]}
            transform={`translate(${pos.x}, ${pos.baseY}) rotate(${pos.angle})`}
          >
            <rect
              x="-4.5"
              y={-len}
              width="9"
              height={len}
              rx="4.5"
              fill={fill}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </g>
        );
      })}
    </svg>
  );
}
