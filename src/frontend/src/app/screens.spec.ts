import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { provideServiceWorker } from "@angular/service-worker";
import { routes } from "./app.routes";
import { AuthService } from "./auth/auth.service";
import { CALL_EVENT, PERSONA_KEY, SIGNED_OUT_KEY, testModeInterceptors, testModeProviders } from "./test-mode/test-mode.stand-in";

describe("signed-in screens", () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors(testModeInterceptors)),
        provideServiceWorker("ngsw-worker.js", { enabled: false }),
        ...testModeProviders,
      ],
    });
  });

  async function open(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness.fixture.nativeElement as HTMLElement;
  }

  it("shows the patient their call buttons and carers", async () => {
    sessionStorage.setItem(PERSONA_KEY, "patient");
    const page = await open("/patient");
    expect(page.querySelectorAll("button.call")).toHaveLength(5);
    expect(page.textContent).toContain("Robin Example");
  });

  it("shows a linked carer their recent calls", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    const page = await open("/carer");
    expect(page.textContent).toContain("Linked.");
    expect(page.textContent).toContain("No calls yet.");
  });

  it("lists a call that arrives while the carer's screen is open", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    const harness = await RouterTestingHarness.create("/carer");
    await harness.fixture.whenStable();
    window.dispatchEvent(new CustomEvent(CALL_EVENT, { detail: { kind: "water", severity: "urgent", at: Date.now() } }));
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector(".recent li")?.textContent).toContain("urgent");
  });

  it("asks an unlinked carer for an invite code", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer-unlinked");
    const page = await open("/carer");
    expect(page.querySelector("input")).not.toBeNull();
  });

  it.each([
    ["patient", "/patient"],
    ["carer", "/carer"],
    ["carer-unlinked", "/carer"],
    ["new", "/role"],
  ])("gives the %s screen at %s one account button and no other sign-out", async (persona, url) => {
    sessionStorage.setItem(PERSONA_KEY, persona);
    const page = await open(url);
    expect(page.querySelectorAll('button[aria-label="Account"]')).toHaveLength(1);
    expect(page.textContent).not.toContain("Sign out");
  });

  it("starts sign-in instead of showing a screen when signed out", async () => {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    const beginLogin = vi.spyOn(TestBed.inject(AuthService), "beginLogin");
    const page = await open("/patient");
    expect(beginLogin).toHaveBeenCalledOnce();
    expect(page.querySelector("button.call")).toBeNull();
  });
});
