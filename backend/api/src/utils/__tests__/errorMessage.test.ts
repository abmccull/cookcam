import { getErrorMessage } from '../errorMessage';

describe('getErrorMessage', () => {
  it('reads Error instances and strings', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
    expect(getErrorMessage('plain')).toBe('plain');
  });

  it('falls back for unknown values', () => {
    expect(getErrorMessage({ code: 1 })).toBe('Unknown error');
    expect(getErrorMessage(undefined)).toBe('Unknown error');
  });
});
