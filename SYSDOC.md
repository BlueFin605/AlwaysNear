# AlwaysNear

Purpose: hospital-style call-button PWA — see `README.md` for the full
pitch and how-it-works flow.

## Tech stack

- **Frontend:** Angular 21 PWA with a service worker (`src/frontend/`),
  standalone components, path URLs (no `#`; CloudFront serves `index.html`
  for any path without a file extension) — `patient` (sends a call), `carer` (receives it),
  `role-select`, plus `auth/` (Cognito OAuth code flow) and `push/`
  (Web Push subscription registration).
- **Backend:** Node.js/TypeScript Lambda (`src/backend/`) behind a REGIONAL
  API Gateway `RestApi` — `db.ts` (DynamoDB), `push.ts` (web-push dispatch),
  `routes.ts` (HTTP handlers).
- **Storage:** DynamoDB (subscriptions + household/user mapping).
- **Auth:** Cognito User Pool with Google federation (Hosted UI) — see
  `cdk/Stacks/AlwaysNearStack.Identity.cs`. API Gateway's Cognito authorizer
  validates the token; the backend also requires `aud` = the app client and
  `token_use` = `id` (`extractAuth` in `src/backend/src/index.ts`). The pool
  can be an external shared one (`identityUserPoolId` + `identityDomain`); the
  stack then creates no pool, Google IdP or Hosted UI domain — see
  `cdk/README.md`.
- **Infra:** C# AWS CDK (`cdk/`) — S3 + CloudFront + Route53 + Cognito +
  Lambda + API Gateway + DynamoDB + SSM Parameter Store (VAPID, Google
  OAuth secrets).
- **Push:** Web Push — see `README.md` Constraints for the VAPID key
  handling policy.

## Where things are

- `src/frontend/` — the Angular PWA. No area-level SYSDOC: ~13 source
  files, small enough to cover here.
- `src/backend/` — the Lambda API. No area-level SYSDOC: 4 source files.
- `cdk/` — the CDK stack. No area-level SYSDOC: `cdk/README.md` covers
  the stack's one-time setup and context keys, and per the no-duplication
  precedence (README outranks SYSDOC) that content isn't restated here.
- `config.example.json` — template for the private `config.json` an
  operator fills in; the real one is kept outside this repo, per `README.md`.

- `src/frontend/src/app/account-menu/` — the round account button on the
  patient, carer and role screens, and on `/faq` when signed in. Sign out and
  the app version are in its menu, and nowhere else.
- `src/frontend/src/app/landing/` — the public page at `/` for visitors. Someone
  signed in gets `home/` at the same address, which sends them on by role.
  Its pictures are in `src/frontend/public/screens/`, which the service worker
  does not download.
- `src/e2e/screenshots/capture.mjs` — takes those pictures, and the one shown
  when a link is shared, from local test mode. A package of its own, so
  Playwright is not installed by the frontend build.
- `src/frontend/scripts/build-env.mjs` — runs before every `npm run build` and
  writes `src/index.production.html`: `index.html` plus the `og:image` tags.
  A bare `ng build` skips it, so build for production with `npm run build`.
- `src/frontend/src/app/faq/` — the public `/faq`. `faq-entries.ts` is the one
  list of questions; the landing page shows those marked `onLanding`.
- `src/frontend/src/app/test-mode/` — local test mode. `test-mode.ts` is the
  empty default; the `test-mode` configuration in `angular.json` replaces it
  with `test-mode.stand-in.ts`. `src/frontend/scripts/check-production-build.mjs`
  runs after every `npm run build` and fails if stand-in code is in the output.

## Running it

Local dev and setup commands are documented in `README.md` (repo overview
and deploy pointer) and `cdk/README.md` (CDK stack setup). Deployment
configuration is kept outside this repo.

## Test mode and screenshots

- Run test mode: `npm run start:test-mode` in `src/frontend`.
- Retake the screenshots and preview picture: `npm run screenshots` in `src/e2e`, after the one-off setup in [README.md](README.md).
