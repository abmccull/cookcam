# CookCam

CookCam is an AI cooking companion. The Expo mobile app scans ingredients, generates recipes, and tracks XP, streaks, and creator features. An Express API talks to Supabase, OpenAI, USDA, and Stripe. A static marketing site lives in `website/`.

This README is the setup path for a new developer.

## Repository layout

| Path | What it is |
| --- | --- |
| `mobile/CookCam` | Expo / React Native app |
| `backend/api` | Express + TypeScript API |
| `website` | Static marketing site |
| `docs/AUDIT-2026-12.md` | December 2026 repository health audit |

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- A Supabase project
- An OpenAI API key
- Expo Go or a simulator for the mobile app

## 1. Clone and install

```bash
git clone https://github.com/abmccull/cookcam.git
cd cookcam
npm run install:all
```

`install:all` installs the mobile app (`--legacy-peer-deps`), API, and website.

## 2. Configure the API

```bash
cp backend/api/.env.example backend/api/.env
```

Fill in at least:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SERVICE_KEY`
- `OPENAI_API_KEY`
- `JWT_SECRET` and `JWT_REFRESH_SECRET` (32+ characters)

Optional for local work: `STRIPE_SECRET_KEY`, `USDA_API_KEY`, `REDIS_URL`, `INTERNAL_API_KEY`.

Start the API:

```bash
cd backend/api
npm run dev
```

The API listens on `PORT` (default `3000`). Health check: `GET /health`.

## 3. Configure the mobile app

```bash
cp mobile/CookCam/.env.example mobile/CookCam/.env
```

`mobile/CookCam/app.config.js` reads:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `API_BASE_URL` (use `http://localhost:3000` on a simulator, or your machine LAN IP on a physical device)

Also set the matching `EXPO_PUBLIC_*` values from `.env.example`. Some mobile services read those names directly.

Start Expo:

```bash
cd mobile/CookCam
npx expo start
```

Then open iOS, Android, or web from the Expo CLI.

## 4. Run the marketing site

```bash
cd website
npm run dev
```

`npm run build` copies HTML, CSS, JS, and images into `website/public`.

## Quality checks

From the repo root:

```bash
npm run lint
npm run typecheck
npm test
npm run build:backend
npm run build:website
```

Per package:

```bash
# API
cd backend/api
npm run lint
npm run type-check
npm run format:check
npm test -- --coverage=false --forceExit
npm run build

# Mobile
cd mobile/CookCam
npm run lint
npm run typecheck
npm test -- --watchAll=false --coverage=false --forceExit
```

GitHub Actions runs the same install, lint, typecheck, and test steps on pull requests.

## Common issues

- **Mobile install peer dependency errors:** use `npm ci --legacy-peer-deps` in `mobile/CookCam`.
- **API fails on boot:** the process validates env vars before listening. Missing `SUPABASE_URL`, `SUPABASE_ANON_KEY`, or `OPENAI_API_KEY` stops startup.
- **Physical device cannot reach the API:** `localhost` is the phone, not your computer. Set `API_BASE_URL` to your LAN IP.
- **Scan endpoint returns 401:** `/api/v1/scan/analyze` now requires a signed-in user.

## Security notes for local setup

- Do not commit `.env` files.
- The Supabase anon key in `mobile/CookCam/expo.json` is a public client key. Still keep service-role keys on the server only.
- Checkout success and cancel URLs must use an allowed CookCam host or the `cookcam://` / `exp://` schemes.

## Further reading

- [December 2026 audit](./docs/AUDIT-2026-12.md)
- [Docs index](./docs/README.md)
