import { describe, it, expect } from 'vitest';
import { isDarkBackground } from './ThemeBridge';

describe('isDarkBackground', () => {
  it('returns true for Telegram dark bg #17212B', () => {
    expect(isDarkBackground('#17212B')).toBe(true);
  });

  it('returns false for pure white #FFFFFF', () => {
    expect(isDarkBackground('#FFFFFF')).toBe(false);
  });

  it('returns true for mid-gray #808080', () => {
    expect(isDarkBackground('#808080')).toBe(true);
  });
});
