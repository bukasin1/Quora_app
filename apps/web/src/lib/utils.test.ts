import { describe, expect, it } from 'vitest';
import { initials, pluralize, timeAgo } from './utils';

describe('utils', () => {
  it('derives initials from up to two words', () => {
    expect(initials('Amaka Chioma Eze')).toBe('AC');
    expect(initials('tunde')).toBe('T');
  });
  it('pluralizes counts', () => {
    expect(pluralize(1, 'answer')).toBe('1 answer');
    expect(pluralize(1200, 'vote')).toBe('1,200 votes');
  });
  it('formats relative times', () => {
    expect(timeAgo(new Date().toISOString())).toBe('just now');
    expect(timeAgo(new Date(Date.now() - 3 * 3600_000).toISOString())).toBe('3 hours ago');
  });
});
