# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Kova Manager — frontend import

Imported only the frontend source from `nahueldevup/markeplace-tool` (commit `4c4814d`). No backend code, database, records or storage were imported. Existing feature modules, generated OpenAPI schema and all `/api/v1` endpoint contracts are retained. No demo records are used outside the imported unit-test fixtures.

The original Vite SPA entry is hosted inside Lovable's TanStack Start client-rendered shell. React 19, HeroUI v3, Tailwind v4 and TanStack Router/Query/Table remain the UI stack. The external FastAPI backend continues to own persistence, validation, auditing and image processing.

### External API

Set `VITE_API_URL` to the reachable existing API origin (paths retain `/api/v1`). The existing server must allow the frontend origin through its existing CORS policy. For local development, `VITE_API_PROXY_TARGET` retains the source proxy target, defaulting to `http://localhost:8000`. A development proxy is not a published reverse proxy. With no accessible API, screens show connection errors and retry controls rather than fabricated content.

### Verification

- `bun run test --maxWorkers=2`: 32 tests, including the original catalog, commercial, stock, publication editor, assignments, images and audit scenarios.
- `bun run lint`: Biome checks for the imported frontend.
- `bun run build`: production output.
- Desktop/mobile browser checks cover real unavailable-API states, filtering, search, retry, all major routes, minimal navigation, collapsed navigation and dark theme.

Live writes, image processing and photo-kit downloads still require the external backend; unit tests exercise their original mocked network contracts but do not prove a live backend connection.
