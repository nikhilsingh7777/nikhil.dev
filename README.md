# Nikhil Singh — Beyond the Screen

Stable Phase 5 portfolio. Static site files are in `dist/`; source tools and regression scripts are in `tools/`.

## Run locally

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. Run `node tools/verify-phase2.mjs` through `node tools/verify-phase5.mjs` from the repository root. The public snapshot excludes the private hosting configuration. Never commit API keys or `.env` files.
