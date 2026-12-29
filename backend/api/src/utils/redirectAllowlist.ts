const DEFAULT_ALLOWED_HOSTS = [
  'localhost',
  '127.0.0.1',
  'cookcam.app',
  'www.cookcam.app',
  'cookcam.vercel.app',
];

const DEFAULT_ALLOWED_SCHEMES = ['https:', 'http:', 'cookcam:', 'exp:'];

function parseAllowedHosts(): string[] {
  const extra = process.env.CHECKOUT_REDIRECT_HOSTS;
  if (!extra) {
    return DEFAULT_ALLOWED_HOSTS;
  }
  return [
    ...DEFAULT_ALLOWED_HOSTS,
    ...extra
      .split(',')
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
  ];
}

/**
 * Allow only known app/web hosts for Stripe checkout redirects.
 */
export function isAllowedCheckoutRedirect(urlValue: unknown): boolean {
  if (typeof urlValue !== 'string' || urlValue.trim() === '') {
    return false;
  }

  try {
    const parsed = new URL(urlValue);
    if (!DEFAULT_ALLOWED_SCHEMES.includes(parsed.protocol)) {
      return false;
    }

    if (parsed.protocol === 'cookcam:' || parsed.protocol === 'exp:') {
      return true;
    }

    const hostname = parsed.hostname.toLowerCase();
    return parseAllowedHosts().some(
      (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}
