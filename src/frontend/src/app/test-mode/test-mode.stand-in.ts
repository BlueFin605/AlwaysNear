import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from "@angular/common/http";
import { Injectable, Provider, isDevMode } from "@angular/core";
import { SwPush, SwUpdate, VersionEvent } from "@angular/service-worker";
import { NEVER, Subject, fromEvent, map, merge, of, throwError } from "rxjs";
import { environment } from "../../environments/environment";
import { CallResult, CarerSummary, InviteResponse, Role, UserRecord } from "../api/api.service";
import { AuthService } from "../auth/auth.service";
import { NotificationState, PushService, PushStatus } from "../push/push.service";

// Replaces test-mode.ts in the "test-mode" build configuration only.
// scripts/check-production-build.mjs fails a production build that contains
// the "alwaysnear.testMode" text, so keep that prefix on the keys below.
export const SIGNED_OUT_KEY = "alwaysnear.testMode.signedOut";
export const PERSONA_KEY = "alwaysnear.testMode.persona";
/** Dispatch a CustomEvent with this name on window to make a call arrive. Its detail is the call. */
export const CALL_EVENT = "alwaysnear.testMode.call";
/** "off", "blocked", "needs-install" or "unsupported". Notifications are on without it. */
export const NOTIFICATIONS_KEY = "alwaysnear.testMode.notifications";
/** Dispatch this on window to make a new version arrive. */
export const UPDATE_EVENT = "alwaysnear.testMode.update";

export const LINKED_PATIENT_ID = "test-patient";
export const EXPIRED_INVITE_CODE = "EXPIRE";

const PERSONAS = ["new", "patient", "carer-unlinked", "carer"] as const;
export type Persona = (typeof PERSONAS)[number];

const CARERS: CarerSummary[] = [
  { userId: "test-carer-1", displayName: "Robin Example" },
  { userId: "test-carer-2", displayName: "Sam Sample" },
];

export function assertTestModeAllowed(production: boolean): void {
  if (production) throw new Error("Local test mode cannot run in a production build");
}

assertTestModeAllowed(environment.production || !isDevMode());

/** Shaped like an ID token, so the screens find an email in it. */
const TOKEN = `test.${btoa(JSON.stringify({ email: "alex@example.com" }))}.mode`;

@Injectable()
export class StandInAuthService extends AuthService {
  override readonly isAuthenticated = (): boolean => sessionStorage.getItem(SIGNED_OUT_KEY) === null;

  override readonly idToken = (): string | undefined => (this.isAuthenticated() ? TOKEN : undefined);

  override async getValidIdToken(): Promise<string | null> {
    return this.idToken() ?? null;
  }

  override forceRefresh(): Promise<string | null> {
    return this.getValidIdToken();
  }

  // The route guard calls this on every signed-out visit, so signing in here
  // would make it impossible to stay signed out.
  override async beginLogin(): Promise<void> {
    console.info(`Test mode: signed out. Remove "${SIGNED_OUT_KEY}" from session storage and reload to sign in.`);
  }

  override async completeLogin(): Promise<void> {
    sessionStorage.removeItem(SIGNED_OUT_KEY);
  }

  override logout(): void {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    window.location.assign("/");
  }
}

function readPersona(): Persona {
  const stored = sessionStorage.getItem(PERSONA_KEY);
  return PERSONAS.find((p) => p === stored) ?? "new";
}

function savePersona(persona: Persona): void {
  sessionStorage.setItem(PERSONA_KEY, persona);
}

function currentUser(): UserRecord {
  const persona = readPersona();
  const user: UserRecord = { userId: "test-user", displayName: "Alex Example" };
  if (persona === "new") return user;
  if (persona === "patient") return { ...user, role: "patient" };
  if (persona === "carer-unlinked") return { ...user, role: "carer" };
  return { ...user, role: "carer", linkedPatientId: LINKED_PATIENT_ID };
}

interface Reply {
  status: number;
  body?: unknown;
}

function refuse(status: number, error: string): Reply {
  return { status, body: { error } };
}

// Mirrors the rules in src/backend/src/routes.ts closely enough to drive the screens.
function reply(req: HttpRequest<unknown>): Reply {
  const route = `${req.method} ${req.url.slice(environment.apiBaseUrl.length)}`;
  const { role, linkedPatientId } = currentUser();

  if (route === "GET /me") return { status: 200, body: currentUser() };

  if (route === "POST /me/role") {
    if (linkedPatientId) return refuse(409, "Role is locked");
    const chosen = (req.body as { role: Role }).role;
    savePersona(chosen === "patient" ? "patient" : "carer-unlinked");
    return { status: 200, body: currentUser() };
  }

  if (route === "GET /me/carers") {
    return role === "patient" ? { status: 200, body: CARERS } : refuse(403, "Only patients have carers");
  }

  if (route === "POST /call") {
    if (role !== "patient") return refuse(403, "Only patients can call");
    const body: CallResult = { delivered: CARERS.length, attempted: CARERS.length };
    return { status: 200, body };
  }

  if (route === "POST /invites") {
    if (role !== "patient") return refuse(403, "Only patients can create invites");
    const body: InviteResponse = { code: "TEST23", expiresAt: Math.floor(Date.now() / 1000) + 24 * 60 * 60 };
    return { status: 201, body };
  }

  const invite = /^POST \/invites\/([^/]+)\/accept$/.exec(route);
  if (invite) {
    if (invite[1] === EXPIRED_INVITE_CODE) return refuse(404, "Invite not found or expired");
    if (role !== "carer") return refuse(403, "Only carers can accept invites");
    if (linkedPatientId) return refuse(409, "Already linked to a patient");
    savePersona("carer");
    return { status: 200, body: { linkedPatientId: LINKED_PATIENT_ID } };
  }

  if (route === "POST /me/subscriptions" || /^DELETE \/me\/subscriptions\/[^/]+$/.test(route)) {
    return { status: 204 };
  }

  return refuse(404, `Test mode has no reply for ${route}`);
}

export const standInApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(`${environment.apiBaseUrl}/`)) return next(req);
  const { status, body } = reply(req);
  if (status >= 400) {
    return throwError(() => new HttpErrorResponse({ status, error: body, url: req.url }));
  }
  return of(new HttpResponse({ status, body, url: req.url }));
};

/** There is no service worker in test mode, so calls arrive as events on window instead. */
const standInSwPush: Pick<SwPush, "isEnabled" | "messages" | "notificationClicks"> = {
  isEnabled: true,
  messages: fromEvent<CustomEvent<object>>(window, CALL_EVENT).pipe(map((event) => event.detail)),
  notificationClicks: NEVER,
};

function notificationState(): NotificationState {
  return (sessionStorage.getItem(NOTIFICATIONS_KEY) as NotificationState | null) ?? "on";
}

@Injectable()
export class StandInPushService extends PushService {
  override async currentState(): Promise<NotificationState> {
    return notificationState();
  }

  override async ensureSubscribed(): Promise<PushStatus> {
    const state = notificationState();
    if (state === "on") return "ok";
    if (state === "off" || state === "blocked") return "denied";
    return state;
  }
}

const noNewVersion = new Subject<VersionEvent>();

/** A new version arrives when UPDATE_EVENT is dispatched. Updating then only reloads. */
const standInSwUpdate: Pick<SwUpdate, "isEnabled" | "versionUpdates" | "unrecoverable" | "checkForUpdate" | "activateUpdate"> = {
  isEnabled: true,
  versionUpdates: merge(
    noNewVersion,
    fromEvent(window, UPDATE_EVENT).pipe(map(() => ({ type: "VERSION_READY" }) as VersionEvent)),
  ),
  unrecoverable: NEVER,
  checkForUpdate: async () => {
    noNewVersion.next({ type: "NO_NEW_VERSION_DETECTED" } as VersionEvent);
    return false;
  },
  activateUpdate: async () => true,
};

export const testModeProviders: Provider[] = [
  { provide: AuthService, useClass: StandInAuthService },
  { provide: SwPush, useValue: standInSwPush },
  { provide: SwUpdate, useValue: standInSwUpdate },
  { provide: PushService, useClass: StandInPushService },
];
export const testModeInterceptors: HttpInterceptorFn[] = [standInApiInterceptor];
