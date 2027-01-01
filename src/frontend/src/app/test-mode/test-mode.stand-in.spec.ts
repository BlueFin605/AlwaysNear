import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { ApiService } from "../api/api.service";
import { authInterceptor } from "../auth/auth.interceptor";
import { AuthService } from "../auth/auth.service";
import * as off from "./test-mode";
import {
  EXPIRED_INVITE_CODE,
  LINKED_PATIENT_ID,
  PERSONA_KEY,
  SIGNED_OUT_KEY,
  assertTestModeAllowed,
  testModeInterceptors,
  testModeProviders,
} from "./test-mode.stand-in";

describe("local test mode", () => {
  let api: ApiService;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor, ...testModeInterceptors])), ...testModeProviders],
    });
    api = TestBed.inject(ApiService);
    auth = TestBed.inject(AuthService);
  });

  it("is off unless the build swaps the stand-in file in", () => {
    expect(off.testModeProviders).toEqual([]);
    expect(off.testModeInterceptors).toEqual([]);
  });

  it("refuses to run in a production build", () => {
    expect(() => assertTestModeAllowed(true)).toThrow(/production/);
    expect(() => assertTestModeAllowed(false)).not.toThrow();
  });

  it("is signed in by default and can stay signed out", async () => {
    expect(await auth.getValidIdToken()).toBeTruthy();

    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    expect(await auth.getValidIdToken()).toBeNull();
    await auth.beginLogin();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it("starts with no role and remembers the chosen one", async () => {
    expect((await firstValueFrom(api.getMe())).role).toBeUndefined();
    await firstValueFrom(api.setRole("patient"));
    expect((await firstValueFrom(api.getMe())).role).toBe("patient");
    expect(await firstValueFrom(api.listCarers())).toHaveLength(2);
  });

  it("links a carer with an invite code, and refuses an expired one", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer-unlinked");
    await expect(firstValueFrom(api.acceptInvite(EXPIRED_INVITE_CODE))).rejects.toMatchObject({ status: 404 });
    await firstValueFrom(api.acceptInvite("TEST23"));
    expect((await firstValueFrom(api.getMe())).linkedPatientId).toBe(LINKED_PATIENT_ID);
  });
});
