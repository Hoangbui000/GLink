# Project Roadmap

**Goal:** Build GLink — a clean, fast web app for URL shortening, QR code generation/customization/download, link management, and click analytics.
**Current Phase:** Complete (v1.0.0 ready to run)

## Milestones
- [x] Phase 1: Project setup & database schema
- [x] Phase 2: Backend API, redirect tracking & QR generation
- [x] Phase 3: Frontend UI (Create & QR Studio, Link Manager, Analytics Dashboard)
- [x] Phase 4: Automated tests, verification & README
- [x] Phase 5: Windows Desktop shortcut & silent background launcher (`scripts/launch.vbs`, `scripts/launch.mjs`, `scripts/stop.mjs`, `assets/glink.ico`)
- [x] Phase 6: Cloud deployment configs (`Dockerfile`, `render.yaml`, `docs/DEPLOY.md`) & publish to GitHub (`Hoangbui000/GLink`)

## Next Steps
1. Run `npm start` and open `http://localhost:3000` to use GLink locally.
2. Optional future enhancements: custom domain deployment (`BASE_URL`), CSV export of analytics, or user authentication if shared across a team.

## Notes / Blockers
- Uses Node.js v24 built-in `node:sqlite` (`DatabaseSync`) and `node:test`.
- All 8 automated tests and live HTTP smoke checks pass (2026-12-27).
