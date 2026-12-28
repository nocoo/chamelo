# Chamelo (守宫)

Chinese-cultural colour atlas (**守宫**, codename Chameleon); React 19 + Vite static SPA deployed to Cloudflare Workers (`chamelo.hexly.ai`).
Docs: [README](README.md) · [Product Spec](docs/01-product-spec.md) · [Brand](docs/brand.md) · [Releasing](docs/releasing.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Local dev: `https://chamelo.dev.hexly.ai` (`127.0.0.1:7061`, `bun run dev` or `cf dev`); reserved test ports E2E `17061`, Playwright/BDD `27061`.
- Cloudflare CLI (`cf@1.0.0` + `cloudflare.config.ts` + `@cloudflare/vite-plugin@2.0.0`): `bun run cf:typegen` (`cf workers types` -> `.cloudflare/types/index.d.ts`), `bun run build` (`cf build` -> `.cloudflare/output/v1/workers/default/assets`), `bun run deploy:check` (`cf deploy --prebuilt --dry-run`).
- `bun run artwork:prepare -- <id> --model gpt-image-2.5-sunburst` runs offline and requires the real `--model` string (cannot infer from pixels).
- `bun run release -- --dry-run` commits locally only; `git config core.hooksPath .githooks` activates `.githooks/pre-commit` (`bun fmt --staged`, `bun lint --staged --max-warnings=0`, index-snapshot `bun check` + `bun test tests/unit`, and `gitleaks` when installed).

## Invariants

- UI copy is Chinese showing **守宫** (no English wordmark); repo, Worker, domain, and code stay `chamelo`; never alter Hexly marks ([brand.md](docs/brand.md)).
- Keep models and pure services separate from React views; no login, CMS, public generation API, or speculative storage without a concrete need.
- Published palettes (`src/data/palettes.ts`) need curated `gpt-image-2.5-sunburst` scenes, 6 swatches, 12 tokens, 60/30/10, preview, exports; no raw pixels.
- Drafts (`src/data/draft-palettes.ts`) stay build-time gated behind `import.meta.env.DEV` (never runtime flag/hidden route) and carry no hex values.
- Derive catalogue numbers from `src/data/collection.ts` position; never store numbers in data.
- `src/services/appearance.ts` opposite-mode derivation must pass `themeContrastChecks`; curated tokens stay authoritative for exports and preview.
- Root `.env` (`AZURE_OPENAI_ENDPOINT`/`AZURE_OPENAI_API_KEY`) is internal generation only; never print, track, or expose via `VITE_` or client code.
- `package.json` is version SSOT (`/live.json` is static liveness per `system1-live`; `/api/live` redirects `301` to `/live.json`); `main` triggers Worker CD (`pipeline.yml` D1–D5 reusing B1 `.cloudflare/output`); no local deploy.

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml), invoked by [pipeline.yml](.github/workflows/pipeline.yml)).

- `L1` runs `bun test tests/unit --coverage` with `base-ci` `lcov_gate.ts` enforcing aggregate `>=90%` lines and `>=90%` functions on `src/services/**/*.ts`, `src/viewmodels/**/*.ts`, and `scripts/lib/**/*.ts` (views excluded); Bun LCOV omits `BRF/BRH` branch totals.
- `S2` uses `bun fmt --check` and `bun lint --max-warnings=0` (`bun:test/no-focused-tests`, `bun:test/no-disabled-tests`); compared with Biome, `bun lint` lacks `css/*`, `html/*`, `performance/noDelete`, and `security/noSecrets` (`gitleaks` covers secrets in `G1` and pre-commit).
- `L2 Runtime` and `L3 Integration`: `N/A` (static Worker SPA without app API); local `pre-push` hook: `planned`.

## Skills

- `chamelo-palette` ([SKILL.md](.agents/skills/chamelo-palette/SKILL.md)): load when authoring, regenerating, auditing, or promoting palettes and artworks.
