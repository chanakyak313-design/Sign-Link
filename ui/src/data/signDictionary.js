/**
 * ASL & Universal Sign Reference Dictionary for Reverse Translation (Speech/Text -> Sign)
 * and Interactive Learning Mode.
 * Finger states: [thumb, index, middle, ring, pinky] -> 'up' | 'curled' | 'side' | 'pinch'
 */

export const SIGN_DICTIONARY = [
  {
    word: 'HELLO',
    category: 'Greetings',
    emoji: '👋',
    handshape: 'Open Palm (5)',
    fingers: ['up', 'up', 'up', 'up', 'up'],
    instructions: 'Extend all five fingers with palm facing outward and wave gently.',
    detectable: true,
  },
  {
    word: 'THANK YOU',
    category: 'Greetings',
    emoji: '🙏',
    handshape: 'Flat Hand',
    fingers: ['side', 'up', 'up', 'up', 'up'],
    instructions: 'Touch fingertips to your chin and move your hand forward toward the listener.',
    detectable: false,
  },
  {
    word: 'I LOVE YOU',
    category: 'Expressions',
    emoji: '🤟',
    handshape: 'ILY Handshape',
    fingers: ['up', 'up', 'curled', 'curled', 'up'],
    instructions: 'Extend thumb, index, and pinky while keeping middle and ring fingers curled.',
    detectable: true,
  },
  {
    word: 'YES',
    category: 'Responses',
    emoji: '✊',
    handshape: 'Closed Fist (S)',
    fingers: ['curled', 'curled', 'curled', 'curled', 'curled'],
    instructions: 'Form a closed fist and nod it slightly up and down like a nodding head.',
    detectable: true,
  },
  {
    word: 'GOOD',
    category: 'Responses',
    emoji: '👍',
    handshape: 'Thumbs Up',
    fingers: ['up', 'curled', 'curled', 'curled', 'curled'],
    instructions: 'Curl four fingers into your palm and point your thumb straight upward.',
    detectable: true,
  },
  {
    word: 'BAD',
    category: 'Responses',
    emoji: '👎',
    handshape: 'Thumbs Down',
    fingers: ['side', 'curled', 'curled', 'curled', 'curled'],
    instructions: 'Curl four fingers into your palm and point your thumb downward.',
    detectable: true,
  },
  {
    word: 'OK',
    category: 'Responses',
    emoji: '👌',
    handshape: 'F / OK Pinch',
    fingers: ['pinch', 'pinch', 'up', 'up', 'up'],
    instructions: 'Pinch thumb and index tips together into a circle; extend middle, ring, and pinky.',
    detectable: true,
  },
  {
    word: 'PEACE',
    category: 'Expressions',
    emoji: '✌️',
    handshape: 'V Handshape',
    fingers: ['curled', 'up', 'up', 'curled', 'curled'],
    instructions: 'Extend index and middle fingers in a V shape with palm facing forward.',
    detectable: true,
  },
  {
    word: 'YOU',
    category: 'Pronouns',
    emoji: '☝️',
    handshape: 'Index Point',
    fingers: ['curled', 'up', 'curled', 'curled', 'curled'],
    instructions: 'Extend only your index finger and point toward the person.',
    detectable: true,
  },
  {
    word: 'CALL ME',
    category: 'Actions',
    emoji: '🤙',
    handshape: 'Y Handshape',
    fingers: ['up', 'curled', 'curled', 'curled', 'up'],
    instructions: 'Extend thumb and pinky while curling the three middle fingers.',
    detectable: true,
  },
  {
    word: 'HELP',
    category: 'Urgent',
    emoji: '🆘',
    handshape: 'Fist on Palm',
    fingers: ['up', 'curled', 'curled', 'curled', 'curled'],
    instructions: 'Place a closed fist (thumbs-up) on your opposite flat palm and lift both upward.',
    detectable: false,
  },
  {
    word: 'WATER',
    category: 'Needs',
    emoji: '💧',
    handshape: 'W Handshape',
    fingers: ['curled', 'up', 'up', 'up', 'curled'],
    instructions: 'Form a W with index, middle, and ring fingers and tap your chin twice.',
    detectable: true,
  },
  {
    word: 'PLEASE',
    category: 'Greetings',
    emoji: '🤲',
    handshape: 'Flat Palm',
    fingers: ['up', 'up', 'up', 'up', 'up'],
    instructions: 'Place your open palm flat on your chest and move it in a gentle circle.',
    detectable: false,
  },
  {
    word: 'STOP',
    category: 'Urgent',
    emoji: '✋',
    handshape: 'Flat Chop',
    fingers: ['up', 'up', 'up', 'up', 'up'],
    instructions: 'Hold one palm flat upward and bring the edge of the other hand down firmly.',
    detectable: false,
  },
];

const SIGN_LOOKUP = new Map(
  SIGN_DICTIONARY.map((entry) => [entry.word.toUpperCase(), entry])
);

/**
 * Converts a spoken/typed sentence into a sequence of matching sign cards,
 * falling back to fingerspelled letter cards for unknown words.
 */
export function textToSignSequence(input) {
  if (!input || !input.trim()) return [];
  const cleaned = input.toUpperCase().replace(/[^A-Z0-9\s]/g, ' ').trim();
  const tokens = cleaned.split(/\s+/);
  const sequence = [];

  for (let i = 0; i < tokens.length; i++) {
    // Check 2-word and 3-word phrases first
    const threeWord = tokens.slice(i, i + 3).join(' ');
    const twoWord = tokens.slice(i, i + 2).join(' ');

    if (SIGN_LOOKUP.has(threeWord)) {
      sequence.push({ type: 'sign', ...SIGN_LOOKUP.get(threeWord) });
      i += 2;
      continue;
    }
    if (SIGN_LOOKUP.has(twoWord)) {
      sequence.push({ type: 'sign', ...SIGN_LOOKUP.get(twoWord) });
      i += 1;
      continue;
    }
    if (SIGN_LOOKUP.has(tokens[i])) {
      sequence.push({ type: 'sign', ...SIGN_LOOKUP.get(tokens[i]) });
      continue;
    }

    // Fallback: fingerspell word
    sequence.push({
      type: 'fingerspell',
      word: tokens[i],
      category: 'Fingerspell',
      emoji: '🔤',
      handshape: `Spell: ${tokens[i].split('').join(' · ')}`,
      fingers: ['up', 'up', 'up', 'up', 'up'],
      instructions: `Fingerspell each letter in "${tokens[i]}" sequentially.`,
      detectable: false,
    });
  }

  return sequence;
}
