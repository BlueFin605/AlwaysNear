import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { provideZonelessChangeDetection } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Router, provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { provideServiceWorker } from "@angular/service-worker";
import { AppComponent } from "./app.component";
import { routes } from "./app.routes";
import { AuthService } from "./auth/auth.service";
import { PushService } from "./push/push.service";
import { RELOAD_PAGE } from "./core/updates/app-updates";
import {
  CALL_EVENT,
  NOTIFICATIONS_KEY,
  PERSONA_KEY,
  SIGNED_OUT_KEY,
  UPDATE_EVENT,
  testModeInterceptors,
  testModeProviders,
} from "./test-mode/test-mode.stand-in";

describe("signed-in screens", () => {
  const reload = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(routes),
        provideHttpClient(withInterceptors(testModeInterceptors)),
        provideServiceWorker("ngsw-worker.js", { enabled: false }),
        ...testModeProviders,
        { provide: RELOAD_PAGE, useValue: reload },
      ],
    });
  });

  async function open(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness.fixture.nativeElement as HTMLElement;
  }

  it("shows the patient their call buttons, with the carers on their own page", async () => {
    sessionStorage.setItem(PERSONA_KEY, "patient");
    const page = await open("/patient");
    expect(page.querySelectorAll("button.call")).toHaveLength(5);
    expect(page.textContent).not.toContain("Robin Example");
    expect(page.textContent).not.toContain("reach nobody");
  });

  it("lists the patient's carers and makes an invite code", async () => {
    sessionStorage.setItem(PERSONA_KEY, "patient");
    const harness = await RouterTestingHarness.create("/carers");
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain("Robin Example");
    page.querySelector<HTMLButtonElement>(".invite-button")!.click();
    await harness.fixture.whenStable();
    expect(page.querySelector("code")?.textContent).toBe("TEST23");
  });

  it("keeps a carer off the carers page", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    await open("/carers");
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe("/carer"));
  });

  it("shows a linked carer their recent calls", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    const page = await open("/carer");
    expect(page.textContent).toContain("Linked.");
    expect(page.textContent).toContain("No calls yet.");
    expect(page.textContent).toContain("Notifications are on");
    expect(page.textContent).not.toContain("will not get calls");
  });

  it.each(["off", "blocked", "needs-install", "unsupported"])("warns a carer whose notifications are %s", async (state) => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    sessionStorage.setItem(NOTIFICATIONS_KEY, state);
    const page = await open("/carer");
    const warning = page.querySelector(".warning");
    expect(warning?.textContent).toContain("This phone will not get calls");
    expect(warning?.querySelector("a")?.getAttribute("href")).toBe("/settings");
    expect(page.textContent).not.toContain("Notifications are on");
  });

  it("sets notifications up when a carer links, and says what went wrong", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer-unlinked");
    sessionStorage.setItem(NOTIFICATIONS_KEY, "blocked");
    const push = vi.spyOn(TestBed.inject(PushService), "ensureSubscribed");
    const harness = await RouterTestingHarness.create("/carer");
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    const input = page.querySelector("input")!;
    input.value = "TEST23";
    input.dispatchEvent(new Event("input"));
    await harness.fixture.whenStable();
    page.querySelector<HTMLButtonElement>(".invite-row button")!.click();
    await harness.fixture.whenStable();
    expect(push).toHaveBeenCalled();
    expect(page.querySelector(".warning")?.textContent).toContain("blocked");
  });

  it("lists a call that arrives while the carer's screen is open", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    const harness = await RouterTestingHarness.create("/carer");
    await harness.fixture.whenStable();
    window.dispatchEvent(new CustomEvent(CALL_EVENT, { detail: { kind: "water", severity: "urgent", at: Date.now() } }));
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector(".recent li")?.textContent).toContain("urgent");
  });

  it("keeps a call that arrives while the carer is on another page", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    const harness = await RouterTestingHarness.create("/carer");
    await harness.navigateByUrl("/more");
    window.dispatchEvent(new CustomEvent(CALL_EVENT, { detail: { kind: "snack", at: Date.now() } }));
    await harness.navigateByUrl("/carer");
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector(".recent li")?.textContent).toContain("snack");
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
  ])("gives the %s screen at %s one More button and no other sign-out", async (persona, url) => {
    sessionStorage.setItem(PERSONA_KEY, persona);
    const page = await open(url);
    expect(page.querySelectorAll('[data-testid="nav-more"]')).toHaveLength(1);
    expect(page.querySelector('[data-testid="nav-more"]')?.textContent).toBe("More");
    expect(page.textContent).not.toContain("Sign out");
  });

  const items = (page: HTMLElement) => Array.from(page.querySelectorAll("nav > *"), (item) => item.textContent?.trim());

  it.each([
    ["patient", ["Carers", "Settings", "FAQ", "Sign out"], "/patient"],
    ["carer", ["Settings", "FAQ", "Sign out"], "/carer"],
    ["new", ["Settings", "FAQ", "Sign out"], "/role"],
  ])("lists the More items for a %s, with a way back", async (persona, expected, back) => {
    sessionStorage.setItem(PERSONA_KEY, persona);
    const page = await open("/more");
    expect(items(page)).toEqual(expected);
    expect(page.querySelector(".back")?.getAttribute("href")).toBe(back);
    expect(page.querySelector(".who")?.textContent).toBe("alex@example.com");
    expect(page.querySelector('[data-testid="app-version"]')?.textContent).toContain("dev");
  });

  it("signs out from More", async () => {
    const logout = vi.spyOn(TestBed.inject(AuthService), "logout").mockImplementation(() => undefined);
    const page = await open("/more");
    page.querySelector<HTMLButtonElement>('[data-testid="sign-out"]')!.click();
    expect(logout).toHaveBeenCalledOnce();
  });

  it.each([
    ["patient", ["Account", "About"]],
    ["carer", ["Account", "This device", "About"]],
  ])("shows a %s their Settings", async (persona, sections) => {
    sessionStorage.setItem(PERSONA_KEY, persona);
    const page = await open("/settings");
    expect(Array.from(page.querySelectorAll("h2"), (h) => h.textContent)).toEqual(sections);
    expect(page.textContent).toContain("alex@example.com");
    expect(page.querySelector("details")?.open).toBe(false);
  });

  it("checks for updates from Settings", async () => {
    const harness = await RouterTestingHarness.create("/settings");
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('[data-testid="check-for-updates"]')!.click();
    await harness.fixture.whenStable();
    expect(page.textContent).toContain("You have the latest version.");
  });

  async function app(url: string) {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.autoDetectChanges();
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    window.dispatchEvent(new Event(UPDATE_EVENT));
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it("offers an update below the patient's call buttons, without reloading", async () => {
    sessionStorage.setItem(PERSONA_KEY, "patient");
    const confirm = vi.spyOn(window, "confirm");
    const { page } = await app("/patient");
    const bars = page.querySelectorAll('[data-testid="update-bar"]');
    expect(bars).toHaveLength(1);
    const lastButton = page.querySelectorAll("button.call")[4];
    expect(lastButton.compareDocumentPosition(bars[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bars[0].textContent).toContain("Unsaved work is lost");
    expect(reload).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("offers an update elsewhere, until Later, and Settings still offers it", async () => {
    sessionStorage.setItem(PERSONA_KEY, "carer");
    const { fixture, page } = await app("/carer");
    expect(page.querySelectorAll('[data-testid="update-bar"]')).toHaveLength(1);
    page.querySelector<HTMLButtonElement>('[data-testid="update-later"]')!.click();
    await fixture.whenStable();
    expect(page.querySelector('[data-testid="update-bar"]')).toBeNull();
    await TestBed.inject(Router).navigateByUrl("/settings");
    await fixture.whenStable();
    expect(page.textContent).toContain("A new version is ready");
  });

  it("starts sign-in instead of showing a screen when signed out", async () => {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    const beginLogin = vi.spyOn(TestBed.inject(AuthService), "beginLogin");
    const page = await open("/patient");
    expect(beginLogin).toHaveBeenCalledOnce();
    expect(page.querySelector("button.call")).toBeNull();
  });
});
