import { isAllowedCheckoutRedirect } from '../redirectAllowlist';

describe('isAllowedCheckoutRedirect', () => {
  it('allows CookCam web and app redirects', () => {
    expect(isAllowedCheckoutRedirect('https://cookcam.app/success')).toBe(true);
    expect(isAllowedCheckoutRedirect('https://www.cookcam.app/cancel')).toBe(true);
    expect(isAllowedCheckoutRedirect('cookcam://checkout/success')).toBe(true);
    expect(isAllowedCheckoutRedirect('http://localhost:3000/billing')).toBe(true);
  });

  it('rejects open redirects and invalid values', () => {
    expect(isAllowedCheckoutRedirect('https://evil.example/phish')).toBe(false);
    expect(isAllowedCheckoutRedirect('javascript:alert(1)')).toBe(false);
    expect(isAllowedCheckoutRedirect('')).toBe(false);
    expect(isAllowedCheckoutRedirect(null)).toBe(false);
  });
});
