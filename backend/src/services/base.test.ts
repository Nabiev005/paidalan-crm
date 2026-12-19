import { describe, expect, it } from 'vitest';
import { baseStatus } from './base.service';

describe('baseStatus', () => {
  it('жабык кадам сүйлөшүүдөн күчтүү', () => {
    expect(baseStatus('WON', 'THINKING')).toBe('SOLD');
    expect(baseStatus('LOST', 'WILL_COME')).toBe('REFUSED');
  });
  it('ачык кардарда акыркы жыйынтык көрүнөт', () => {
    expect(baseStatus('OPEN', null)).toBe('NONE');
    expect(baseStatus('OPEN', 'NO_ANSWER')).toBe('NO_ANSWER');
    expect(baseStatus('OPEN', 'REFUSED')).toBe('CALL_LATER');
  });
});
