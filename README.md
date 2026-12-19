# IFSC Lookup

A fast, accessible IFSC (Indian Financial System Code) lookup tool. Enter an 11-character
IFSC code and see the bank, branch, address, MICR code, SWIFT code and payment facilities.

The project started as a small Python script (`ifsc.py`, kept for reference) that called the
public [Razorpay IFSC API](https://ifsc.razorpay.com/). It is now a TypeScript monorepo with
a static web app, three small HTTP services and one shared package.

![IFSC Lookup — desktop view](docs/screenshot.png)

## Architecture

```
.
├── packages/
│   └── shared/            Domain logic, DTOs, schemas, ports, errors, logging, Razorpay client
├── services/
│   ├── validation/        Checks IFSC format and returns parsed parts        (port 4102)
│   ├── lookup/            Fetches bank details with a bounded TTL cache       (port 4101)
│   └── gateway/           Public API: validates, then looks up an IFSC code   (port 4100)
├── apps/
│   └── web/               React + Vite + TypeScript static site for GitHub Pages
├── scripts/
│   ├── serve-web.mjs      Serves apps/web/dist under /IFSC/
│   └── screenshot.mjs     Captures docs/screenshot.png with headless Chrome
└── .github/workflows/
    └── deploy-pages.yml   Builds and deploys apps/web/dist to GitHub Pages
```

### Request flow

1. **Web app** (`apps/web`) validates the code locally as you type. It calls the gateway when
   `VITE_GATEWAY_URL` is set. If the gateway is missing or unreachable, the app falls back to
   the public Razorpay IFSC API directly, so the static site always works.
2. **Gateway** (`services/gateway`) `GET /api/ifsc/:ifsc` checks the format, calls the validation
   service, then calls the lookup service and returns one response.
3. **Validation** (`services/validation`) `GET /validate/:ifsc` and `POST /validate` use the pure
   parser in `packages/shared`.
4. **Lookup** (`services/lookup`) `GET /lookup/:ifsc` wraps the Razorpay client in a TTL cache.

Each service is an independent Node process. You can build, test, start and deploy each one on
its own. All contracts (request/response DTOs, Zod schemas, ports, error codes) live in
`packages/shared`.

### Design notes

- **SOLID and separation of concerns:** transport (Express routes), use cases (`service.ts`)
  and adapters (HTTP clients, Razorpay client, cache) are separate modules. Use cases depend on
  ports (`IfscValidatorPort`, `IfscLookupPort`), never on concrete HTTP clients.
- **Dependency injection:** `createApp(deps)` receives a logger, service and ports. Tests inject
  fakes; servers inject real adapters.
- **Strict typing:** TypeScript strict mode with `noUncheckedIndexedAccess`,
  `verbatimModuleSyntax` and Zod validation at the edges.
- **Centralized error handling:** typed `AppError` subclasses map to HTTP status codes and one
  JSON error envelope `{ error: { code, message, details? }, requestId }`.
- **Structured logging:** one JSON line per request and event (`level`, `time`, `service`,
  `requestId`, `durationMs`, ...).
- **Input validation:** IFSC codes are normalized (trim, upper-case) and checked against
  `^[A-Z]{4}0[A-Z0-9]{6}$`; request bodies and upstream payloads use Zod.

## Requirements

- Node.js 22.12 or newer (tested on Node 26)
- npm 11 or newer

## Local commands

```bash
npm install            # install all workspace dependencies
npm run build          # build shared, all services and the web app
npm run build:web      # build shared + web app only
npm run lint           # ESLint (flat config, TypeScript)
npm run format         # write Prettier formatting
npm run format:check   # check formatting
npm run typecheck      # type-check every workspace
npm run test           # run all unit and integration tests (Vitest)
npm run check          # build + lint + format check + tests
```

### Microservices

Start the three services in separate terminals (build first with `npm run build:services`):

```bash
npm run start:validation   # http://127.0.0.1:4102
npm run start:lookup       # http://127.0.0.1:4101
npm run start:gateway      # http://127.0.0.1:4100
```

For development with auto-reload, use `npm run dev:validation`, `npm run dev:lookup` and
`npm run dev:gateway`.

| Service    | Default URL             | Endpoints                                              |
| ---------- | ----------------------- | ------------------------------------------------------ |
| Gateway    | `http://127.0.0.1:4100` | `GET /health`, `GET /api/ifsc/:ifsc`                   |
| Lookup     | `http://127.0.0.1:4101` | `GET /health`, `GET /lookup/:ifsc`                     |
| Validation | `http://127.0.0.1:4102` | `GET /health`, `GET /validate/:ifsc`, `POST /validate` |

Example:

```bash
curl http://127.0.0.1:4100/api/ifsc/HDFC0000001
curl http://127.0.0.1:4100/api/ifsc/NOPE     # 400 VALIDATION_ERROR
```

#### Environment variables

| Variable                 | Service      | Default                                          |
| ------------------------ | ------------ | ------------------------------------------------ |
| `PORT`                   | all services | `4100` gateway, `4101` lookup, `4102` validation |
| `HOST`                   | all services | `127.0.0.1`                                      |
| `LOG_LEVEL`              | all services | `info`                                           |
| `VALIDATION_SERVICE_URL` | gateway      | `http://127.0.0.1:4102`                          |
| `LOOKUP_SERVICE_URL`     | gateway      | `http://127.0.0.1:4101`                          |
| `CORS_ORIGINS`           | gateway      | `*` (comma-separated list is also accepted)      |
| `UPSTREAM_TIMEOUT_MS`    | gateway      | `6000`                                           |
| `RAZORPAY_BASE_URL`      | lookup       | `https://ifsc.razorpay.com`                      |
| `RAZORPAY_TIMEOUT_MS`    | lookup       | `8000`                                           |
| `CACHE_TTL_MS`           | lookup       | `600000` (10 minutes)                            |
| `CACHE_MAX_ENTRIES`      | lookup       | `500`                                            |

A port set to `0` or an empty value falls back to the default port.

### Web app

```bash
npm run dev:web        # Vite dev server
npm run build:web      # production build into apps/web/dist (base path /IFSC/)
npm run serve:web      # serve apps/web/dist at http://127.0.0.1:4173/IFSC/
```

Web build variables (set in a `.env` file inside `apps/web` or in the shell):

| Variable                 | Default                     | Purpose                                      |
| ------------------------ | --------------------------- | -------------------------------------------- |
| `VITE_GATEWAY_URL`       | _(empty)_                   | Gateway URL. Empty means Razorpay API direct |
| `VITE_RAZORPAY_BASE_URL` | `https://ifsc.razorpay.com` | Public API used for the static fallback      |

The site is built with `base: '/IFSC/'`, so it works at `https://<user>.github.io/IFSC/`.
`scripts/serve-web.mjs` serves the same layout locally and returns `index.html` for unknown
paths (static client-side fallback). The app supports `?q=HDFC0000001` links, remembers recent
searches in `localStorage`, copies the IFSC code, and shows instant validation feedback.

## Tests

```bash
npm run test
```

| Workspace             | Coverage                                                                  |
| --------------------- | ------------------------------------------------------------------------- |
| `packages/shared`     | IFSC parsing, normalization, validation rules, Razorpay client error maps |
| `services/validation` | Handler and route integration tests with Supertest                        |
| `services/lookup`     | Handler tests, error mapping, cache TTL and eviction                      |
| `services/gateway`    | Orchestration, error mapping, CORS, HTTP client adapters                  |
| `apps/web`            | Repository fallback logic and core UI flows with Testing Library          |

## GitHub Pages deployment

The workflow `.github/workflows/deploy-pages.yml` builds `@ifsc/shared` and `@ifsc/web`, uploads
`apps/web/dist` as the Pages artifact and deploys it. It runs on pushes to `main`/`master` and
can be started by hand with `workflow_dispatch`.

Steps:

1. Push the repository to GitHub.
2. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually).
4. The site is published at `https://<user>.github.io/IFSC/`. Because no gateway is reachable
   from static hosting, the app queries `https://ifsc.razorpay.com` directly.

To point the static site at a deployed gateway, add `VITE_GATEWAY_URL` to the build step in the
workflow and allow the Pages origin in `CORS_ORIGINS` on the gateway.

## Regenerating the screenshot

```bash
npm run build:web
npm run serve:web &   # http://127.0.0.1:4173/IFSC/
SCREENSHOT_URL="http://127.0.0.1:4173/IFSC/?q=HDFC0000001" npm run screenshot
```

The script uses Playwright with the installed Google Chrome and writes `docs/screenshot.png`.
