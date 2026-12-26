# Auth Web

Auth Web is a React and TypeScript management interface for an Apized authentication service. It connects to a separately deployed auth server; it does not provide the authentication backend or a database itself.

## What it does

- Browse and manage users, roles, permissions, and OAuth provider configuration.
- View audit information and create expiring user tokens where permitted.
- Sign in with email and password, configured social providers, or a supported passkey.
- Manage passkeys and API keys on the signed-in user's own page. Administrators can view, create, and revoke API keys for other users. An API key's secret is shown only when the key is created.

Available actions depend on the auth server's configuration and the signed-in user's permissions. Some UI controls, including password reset and registration, are not implemented.

## Getting started

### Prerequisites

- [Bun](https://bun.sh) 1.x, which installs dependencies and runs the scripts. Vite and Vitest come from the project's dependencies.
- A reachable auth server and an account with the appropriate permissions. Configure the server to accept browser requests and credentials from the frontend origin, including any required CORS and cookie settings.
- For passkeys, a compatible browser and a suitable secure context, with WebAuthn configured on the auth server.

### Install and run

```sh
bun install
bun run dev
```

The development server normally opens at [http://localhost:3000](http://localhost:3000) and moves to the next free port when that one is taken. Before signing in, check the auth server URL in `public/env-config.js` as described below. The application uses hash-based routes, such as `/#/users` and `/#/roles`.

## Configuration

`index.html` loads `env-config.js` before the application. This file defines the browser-visible runtime configuration:

```js
window._env_ = {
  AUTH_SERVER_URL: 'https://your-auth-server.example.com'
};
```

The checked-in development configuration points to `https://auth-server.mooglest.com`. For local development, change `public/env-config.js` to point to the intended server; avoid committing environment-specific changes. If `AUTH_SERVER_URL` is empty, the application falls back to `https://auth-server.local.mooglest.com`. The `window._env_` object itself must be defined.

For the Docker image, `public/env.sh` generates `env-config.js` from the container environment at startup. Set `AUTH_SERVER_URL` on the container. **The script writes all container environment variables into a publicly served JavaScript file**; do not supply secrets or other sensitive values as container environment variables with the current startup script. Runtime configuration is public, not a secret store.

Requests to the auth server include credentials. The frontend's visibility checks are not an authorization boundary: the auth server must enforce permissions and API key ownership on every relevant request.

## Commands

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the Vite development server (`bun run start` is an alias). |
| `bun run test` | Run the Vitest test runner in watch mode. |
| `bun run test:ci` | Run the test suite once, suitable for CI or a local check. |
| `bun run typecheck` | Type-check the project without emitting files. |
| `bun run build` | Type-check, then create an optimized static production build in `build/`. |
| `bun run preview` | Serve the production build locally. |
| `bun run patch`, `bun run minor`, `bun run major` | Run the corresponding release command; these modify version control state and publish a release. |

Tests run in jsdom through Vitest with globals enabled, so `describe`, `test`, `expect`, and `vi` are available without imports. `src/setupTests.ts` registers the jest-dom matchers.

## Docker and deployment

Build and run the image locally:

```sh
docker build -t auth-web .
docker run --rm -p 8080:80 \
  -e AUTH_SERVER_URL=https://your-auth-server.example.com \
  auth-web
```

Open [http://localhost:8080](http://localhost:8080). The image builds the static application with Bun and Vite and serves it with nginx. The nginx configuration falls back to `index.html` for paths that do not match a static file; this also supports the `/auth/login/:slug` social-login callback path.

The GitHub Actions workflow builds and publishes multi-platform images to `ghcr.io/apized/auth-web` for configured branch and tag events. Release scripts use the `release` CLI and may require GitHub authentication. A release can create and push a version commit and tag before GitHub release publication completes; check both Git and GitHub release state before retrying a failed release.

Generated API descriptors in `src/api/generated.ts` come from `contract/auth-openapi.json`, a committed snapshot of the OpenAPI document the auth server serves, using `@apized/codegen@0.1.12`. Regeneration is offline and deterministic:

- `bun run codegen:snapshot` re-reads the served document (following the target's Swagger UI bootstrap) into `contract/auth-openapi.json`. Override the target with `APIZED_CONTRACT_URL`; the default is the staging deployment, which tracks the newest contract.
- `bun run codegen` regenerates `src/api/generated.ts` from that snapshot.
- `bun run codegen:check` fails when the committed descriptors do not match the snapshot. CI runs it as a release gate, so drift cannot ship.
- `bun run codegen:drift` compares the committed descriptors against the live server. The scheduled `Contract drift` workflow runs it and reports, but nothing depends on it: a server deploy must never block a web release.

The snapshot is generated from the newest contract, which the server does not always match: production and coimbra run auth-server 1.1.3 while the snapshot describes 1.1.13. That skew is deliberate, because the alternative is describing a server nobody intends to keep. What it means in practice:

- Every path the generated descriptors use exists on both contracts (`/roles`, `/users`, `/oauths`, `/apiKeys`, `/passkeys`). The only path 1.1.13 adds is `/tokens/self`, which this app does not call.
- Every model is field-identical across the two contracts - compare `role`/`user`/`oauth`/`apiKey`/`passkey` on the older server with `AuthRole`/`AuthUser`/`AuthOauth`/`AuthApiKey`/`AuthPasskey` on the newer one. They differ only in name: 1.1.13 gives the resource models an `Auth` prefix because the unprefixed names belong to the core security models that token endpoints return. Comparing same-named schemas across versions is misleading; `Role` in one contract is not `Role` in the other.
- So an older server is skew, not breakage: nothing the app calls is missing and no field it reads has moved.
- Passkeys are the exception, and it is a contract gap rather than field skew. An older server serves the same six passkey paths, but its document declares none of the challenge schemas (`RegistrationOptions`, `AuthenticationOptions`, `RelyingParty`, `CredentialDescriptor`, `UserIdentity`): the challenge responses are unconstrained objects. The routes therefore exist while the option payloads are undeclared, which is why the ceremony cannot work there - and why client-side validation has nothing to validate against. 1.1.3 also predates the relying-party policy, so nothing refuses a bad rp-id/origin pairing.

Do not regenerate against an older server to "match" it. That reintroduces the numeric-suffix churn (`Role_1`, `User_1`) and pins the app to a contract on its way out.

Read the generator's stderr notes before committing a regenerated file. They report every skipped custom route - token, permission, passkey and verification actions are `endpoint()`-only and hand-typed by design, not by oversight - and warn when a model resolves to a numerically suffixed schema name, which signals duplicate simple names in the document and a contract that has not been pinned.

## Project layout

- `src/pages/` — user, role, and OAuth management screens.
- `src/components/` and `src/atoms/` — reusable UI and feature components.
- `src/api/` — auth server clients, models, hooks, and WebAuthn helpers.
- `src/context/` — signed-in user and permission context.
- `index.html` and `vite.config.mts` — the Vite entry point and build configuration.
- `public/` — runtime configuration and static assets copied to the build root.
- `.github/workflows/` — container build and publishing workflow.

## Contributing

Keep changes focused, add tests for behavior changes, and run the test suite and production build before submitting changes. Do not commit credentials or environment-specific server configuration. Coordinate auth server API or permission changes with the backend, since this repository contains only the frontend.
