# IFSC Lookup

Fast, accessible IFSC (Indian Financial System Code) lookup. Enter an 11-character code to see bank, branch, address, MICR and SWIFT details. Static web app plus three small HTTP services.

![IFSC Lookup — desktop view](docs/screenshot.png)

## Run

```bash
npm install
npm run build
npm run start:validation   # 4102
npm run start:lookup       # 4101
npm run start:gateway      # 4100
npm run serve:web          # http://127.0.0.1:4173/IFSC/
```

## Commands

```bash
npm run dev:web     # Vite dev server
npm run build:web   # build web app
npm run test        # all tests
npm run check       # build + lint + format + tests
```

## Ports

- Gateway: 4100 (`/health`, `/api/ifsc/:ifsc`)
- Lookup: 4101 (`/health`, `/lookup/:ifsc`)
- Validation: 4102 (`/health`, `/validate/:ifsc`, `POST /validate`)

## Config

`PORT`, `HOST`, `LOG_LEVEL` (all). Gateway: `VALIDATION_SERVICE_URL`, `LOOKUP_SERVICE_URL`, `CORS_ORIGINS`, `UPSTREAM_TIMEOUT_MS`. Lookup: `RAZORPAY_BASE_URL`, `RAZORPAY_TIMEOUT_MS`, `CACHE_TTL_MS`, `CACHE_MAX_ENTRIES`. Web: `VITE_GATEWAY_URL`, `VITE_RAZORPAY_BASE_URL`.

## GitHub Pages

Workflow `.github/workflows/deploy-pages.yml` builds and deploys `apps/web/dist`. Set **Settings → Pages → Source = GitHub Actions**, then push to `master` or run the workflow manually. The static site calls the public Razorpay IFSC API directly.
