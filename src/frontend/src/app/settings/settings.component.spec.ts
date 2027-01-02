import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { SwPush, SwUpdate } from "@angular/service-worker";
import { Subject } from "rxjs";
import { environment } from "../../environments/environment";
import { AuthService } from "../auth/auth.service";
import { AppUpdates, RELOAD_PAGE } from "../core/updates/app-updates";
import { PatientCalls } from "../patient/patient-calls";
import { PushService } from "../push/push.service";
import { SettingsComponent } from "./settings.component";

const url = (path: string) => `${environment.apiBaseUrl}${path}`;
const FAILURE = { status: 500, statusText: "Server Error" };

describe("Settings", () => {
  let fixture: ComponentFixture<SettingsComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;
  const reload = vi.fn();
  const sw = {
    isEnabled: true,
    versionUpdates: new Subject<{ type: string }>(),
    unrecoverable: new Subject<object>(),
    checkForUpdate: vi.fn(async () => false),
    activateUpdate: async () => true,
  };

  function open(isEnabled = true): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { idToken: () => undefined } },
        { provide: SwPush, useValue: { isEnabled } },
        { provide: SwUpdate, useValue: { ...sw, isEnabled } },
        { provide: PushService, useValue: {} },
        { provide: RELOAD_PAGE, useValue: reload },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SettingsComponent);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    reload.mockClear();
  });

  afterEach(() => vi.restoreAllMocks());

  const button = (name: string) =>
    Array.from(page.querySelectorAll("button")).find((b) => b.textContent?.trim() === name);

  async function check(): Promise<void> {
    await fixture.componentInstance.check();
    fixture.detectChanges();
  }

  it("says when it could not check", async () => {
    open();
    await check();
    expect(page.textContent).toContain("Could not check");
  });

  it("says when this browser cannot look for new versions", async () => {
    open(false);
    await check();
    expect(page.textContent).toContain("cannot look for new versions");
  });

  it("holds Update back while a call is being sent, and says why", () => {
    open();
    const updates = TestBed.inject(AppUpdates);
    updates.start();
    sw.versionUpdates.next({ type: "VERSION_READY" });
    fixture.detectChanges();
    expect(button("Update")).toBeDefined();

    TestBed.inject(PatientCalls).send({ kind: "water" }, "Water");
    fixture.detectChanges();
    expect(button("Update")).toBeUndefined();
    expect(page.textContent).toContain("call is being sent");

    http.expectOne(url("/call")).flush("nope", FAILURE);
    fixture.detectChanges();
    expect(button("Update")).toBeDefined();
  });

  it("says the profile could not be loaded, and tries again", () => {
    open();
    http.expectOne(url("/me")).flush("nope", FAILURE);
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");

    button("Try again")!.click();
    http.expectOne(url("/me")).flush({ userId: "p", role: "patient", displayName: "Alex" });
    fixture.detectChanges();
    expect(page.textContent).toContain("Alex");
    expect(page.querySelector('[role="alert"]')?.textContent?.trim()).toBe("");
  });
});
