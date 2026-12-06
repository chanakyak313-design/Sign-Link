import { textToSignSequence } from '../signDictionary';

describe('signDictionary.textToSignSequence', () => {
  test('maps known phrases and falls back to fingerspelling for unknown words', () => {
    const seq = textToSignSequence('Hello I Love You Alex');
    expect(seq.map((s) => s.word)).toEqual(['HELLO', 'I LOVE YOU', 'ALEX']);
    expect(seq[0].type).toBe('sign');
    expect(seq[1].type).toBe('sign');
    expect(seq[2].type).toBe('fingerspell');
  });

  test('returns empty array for blank input', () => {
    expect(textToSignSequence('   ')).toEqual([]);
  });
});
