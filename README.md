# AlwaysNear

A hospital-style call-button PWA. One person taps "Water" / "Just need you here" / etc. on their phone; another person's phone receives a Web Push notification.

Inspired by airline seatback panels — small, focused, fun.

## What this repo contains

- `src/frontend/` — Angular PWA (call buttons + service worker for receiving pushes)
- `src/e2e/` — script that takes the landing page's pictures
- `src/backend/` — Node.js Lambda that registers Web Push subscriptions and dispatches notifications
- `cdk/` — C# CDK project: S3 + CloudFront + Route53 + Cognito + Lambda + API Gateway + DynamoDB + SSM Parameter Store (VAPID)
- `config.example.json` — fill in to deploy your own instance

## How it works

1. Both phones open the PWA, install it (Add to Home Screen), and sign in via Cognito.
2. Each phone registers its Web Push subscription with the backend (`POST /subscriptions`).
3. The "patient" taps a request button → `POST /call` → backend sends a Web Push to every other registered device for the same user/household.
4. The "carer" phone's service worker shows the notification (and a sound).

## Finding your way round

A patient's screen is the call buttons. A carer's screen lists recent calls, and says plainly when that phone will not get calls. Each has a **More** button at the top right, leading to Carers (patients), Settings, FAQ, Sign out, and who is signed in with the version. Settings holds the account, notifications on this device (carers) and the version with **Check for updates**.

A new version is offered with **Update** and **Later**, and the app never reloads without being asked.

## Running the frontend locally

From `src/frontend/`, after `npm ci`:

- `npm test` runs the tests once, without a browser, and exits.
- `npm run start:test-mode` serves the app with a stand-in sign-in and made-up API replies, so the signed-in screens open without a deployed backend.
- `npm run build` makes the production build, then fails if any test mode code is in it. Build for production only this way: `ng build` on its own skips the step that writes `src/index.production.html` and the test mode check.

Test mode reads two session storage keys. Set them in the browser's developer tools, then reload:

| Key | Value | Effect |
| --- | --- | --- |
| `alwaysnear.testMode.signedOut` | any | Stays signed out until the key is removed. "Sign out" sets it. |
| `alwaysnear.testMode.persona` | `new` (default), `patient`, `carer-unlinked`, `carer` | Who is signed in. Choosing a role or linking with an invite code updates it. |
| `alwaysnear.testMode.notifications` | `off`, `blocked`, `needs-install`, `unsupported` | How notifications stand on a carer's device. On without it. |

Any six-character invite code links a carer, except `EXPIRE`, which is refused. Real push notifications do not work in test mode. To make a call arrive on the carer's screen, run this in the browser's console:

```js
dispatchEvent(new CustomEvent("alwaysnear.testMode.call", { detail: { kind: "water", severity: "mild", at: Date.now() } }));
```

To make a new version arrive, run `dispatchEvent(new Event("alwaysnear.testMode.update"))`.

## Landing page pictures

Take them again when a screen they show changes. From `src/e2e/`, with the frontend's packages installed:

```
npm ci
npx playwright install chromium
npm run screenshots
```

The script starts local test mode itself and writes to `src/frontend/public/screens/`.

## Link preview

Set `NG_APP_COGNITO_REDIRECT_URI` to the site's sign-in return address (`https://<your domain>/auth/callback`) when running `npm run build`. The picture in a link preview needs the site's full address, and the build takes it from there. Without it the build works, but a shared link shows no picture.

## Deployment

This is the public, generic code. Deployment configuration is kept outside this repo.

To deploy your own instance, copy `config.example.json` → `config.json` in your own private repo, fill it in (domain, account ID, cert ARNs, optional shared-identity settings; see `cdk/README.md`), and run CDK.

## Constraints

- No always-on infra (everything pay-as-you-go)
- Public endpoints behind Cognito JWT. API Gateway validates the signature;
  the backend also requires an ID token issued to this app's client, so
  other apps' tokens from a shared user pool are rejected
- VAPID keys live in SSM Parameter Store as SecureString — never in code or config.json
