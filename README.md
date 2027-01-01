# AlwaysNear

A hospital-style call-button PWA. One person taps "Water" / "Just need you here" / etc. on their phone; another person's phone receives a Web Push notification.

Inspired by airline seatback panels — small, focused, fun.

## What this repo contains

- `src/frontend/` — Angular PWA (call buttons + service worker for receiving pushes)
- `src/backend/` — Node.js Lambda that registers Web Push subscriptions and dispatches notifications
- `cdk/` — C# CDK project: S3 + CloudFront + Route53 + Cognito + Lambda + API Gateway + DynamoDB + SSM Parameter Store (VAPID)
- `config.example.json` — fill in to deploy your own instance

## How it works

1. Both phones open the PWA, install it (Add to Home Screen), and sign in via Cognito.
2. Each phone registers its Web Push subscription with the backend (`POST /subscriptions`).
3. The "patient" taps a request button → `POST /call` → backend sends a Web Push to every other registered device for the same user/household.
4. The "carer" phone's service worker shows the notification (and a sound).

## Running the frontend locally

From `src/frontend/`, after `npm ci`:

- `npm test` runs the tests once, without a browser, and exits.
- `npm run start:test-mode` serves the app with a stand-in sign-in and made-up API replies, so the signed-in screens open without a deployed backend.
- `npm run build` makes the production build, then fails if any test mode code is in it.

Test mode reads two session storage keys. Set them in the browser's developer tools, then reload:

| Key | Value | Effect |
| --- | --- | --- |
| `alwaysnear.testMode.signedOut` | any | Stays signed out until the key is removed. "Sign out" sets it. |
| `alwaysnear.testMode.persona` | `new` (default), `patient`, `carer-unlinked`, `carer` | Who is signed in. Choosing a role or linking with an invite code updates it. |

Any six-character invite code links a carer, except `EXPIRE`, which is refused. Push notifications do not work in test mode.

## Deployment

This is the public, generic code. Deployment configuration is kept outside this repo.

To deploy your own instance, copy `config.example.json` → `config.json` in your own private repo, fill it in (domain, account ID, cert ARNs, optional shared-identity settings; see `cdk/README.md`), and run CDK.

## Constraints

- No always-on infra (everything pay-as-you-go)
- Public endpoints behind Cognito JWT. API Gateway validates the signature;
  the backend also requires an ID token issued to this app's client, so
  other apps' tokens from a shared user pool are rejected
- VAPID keys live in SSM Parameter Store as SecureString — never in code or config.json
