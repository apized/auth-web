# Agent guidance

Auth Web is a React/TypeScript frontend for a separate Apized auth server. For setup, runtime configuration, deployment, and release behavior, read [README.md](README.md).

## Working in this repository

- Follow nearby patterns: pages compose shared components; generic auth API definitions and hooks live in `src/api/Config.ts` and `src/api/ApiHooks.ts`. API keys and passkeys have dedicated clients.
- Preserve credentialed requests and the existing auth-server contract. A UI visibility check is not authorization; ownership and permissions must be enforced by the backend. Do not claim a frontend-only change secures an endpoint.
- Keep API key secrets out of logs, fixtures, and persistent UI state beyond the existing one-time display. Passkey changes must account for WebAuthn browser and server requirements.
- Runtime configuration is public. `public/env.sh` currently writes container environment variables into a served JavaScript file; never treat it as a secret store.
- Normal application routes use `HashRouter`; social-login callbacks also use a pathname route. Preserve both when changing routing or deployment.

## Verification

- Add or update Jest/React Testing Library tests for behavior changes; reproduce bugs before fixing them when practical.
- Run `CI=true npm test -- --watch=false --runInBand` and `npm run build` for application changes. Report checks that could not be run.
- Release scripts modify version control state and publish; run them only when requested. A failed release may already have pushed its commit and tag, so inspect remote and GitHub release state before retrying.
