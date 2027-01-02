import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { Router, provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { provideServiceWorker } from "@angular/service-worker";
import { routes } from "./app.routes";
import { AuthService } from "./auth/auth.service";
import { FAQ } from "./faq/faq-entries";
import { PERSONA_KEY, SIGNED_OUT_KEY, testModeInterceptors, testModeProviders } from "./test-mode/test-mode.stand-in";

describe("public pages", () => {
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

  const address = (): string => TestBed.inject(Router).url;
  const openQuestions = (page: HTMLElement): string[] => Array.from(page.querySelectorAll("details[open]"), (d) => d.id);

  it.each(["/", "/no-such-page"])("shows a visitor the landing page at %s without starting sign-in", async (url) => {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    const beginLogin = vi.spyOn(TestBed.inject(AuthService), "beginLogin");
    const page = await open(url);
    expect(page.querySelector("app-landing")).not.toBeNull();
    expect(address()).toBe("/");
    expect(beginLogin).not.toHaveBeenCalled();
  });

  it.each([
    ["new", "/role"],
    ["patient", "/patient"],
    ["carer", "/carer"],
  ])("sends a signed-in %s from / to %s", async (persona, expected) => {
    sessionStorage.setItem(PERSONA_KEY, persona);
    const page = await open("/");
    await vi.waitFor(() => expect(address()).toBe(expected));
    expect(page.querySelector("app-landing")).toBeNull();
  });

  it("opens the app, not the landing page, after returning from sign-in", async () => {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    sessionStorage.setItem(PERSONA_KEY, "patient");
    await open("/auth/callback?code=test&state=test");
    await vi.waitFor(() => expect(address()).toBe("/patient"));
  });

  it("shows nothing until it is known who is signed in", async () => {
    let answer: (token: string | null) => void = () => undefined;
    vi.spyOn(TestBed.inject(AuthService), "getValidIdToken").mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const harness = await RouterTestingHarness.create();
    const arrived = harness.navigateByUrl("/");
    await new Promise((resolve) => setTimeout(resolve));
    expect(harness.routeNativeElement).toBeNull();

    answer(null);
    await arrived;
    expect(harness.routeNativeElement?.tagName).toBe("APP-LANDING");
  });

  it("shows the landing page when the sign-in check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(TestBed.inject(AuthService), "getValidIdToken").mockRejectedValue(new Error("bad reply"));
    const page = await open("/");
    expect(page.querySelector("app-landing")).not.toBeNull();
  });

  it("shows a visitor every question, closed, with ways to the landing page and sign-in", async () => {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    const beginLogin = vi.spyOn(TestBed.inject(AuthService), "beginLogin");
    const page = await open("/faq");
    expect(Array.from(page.querySelectorAll("summary"), (s) => s.textContent)).toEqual(FAQ.map((entry) => entry.question));
    expect(openQuestions(page)).toEqual([]);
    expect(page.querySelector("a.home")?.getAttribute("href")).toBe("/");
    expect(page.querySelector('[data-testid="nav-more"]')).toBeNull();
    expect(beginLogin).not.toHaveBeenCalled();

    page.querySelector<HTMLButtonElement>("button.sign-in")!.click();
    expect(beginLogin).toHaveBeenCalledOnce();
  });

  it("says so on the FAQ when sign-in cannot start", async () => {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(TestBed.inject(AuthService), "beginLogin").mockRejectedValue(new Error("no crypto"));
    const harness = await RouterTestingHarness.create("/faq");
    const page = harness.fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>("button.sign-in")!.click();
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelector('[role="alert"]')?.textContent).toContain("could not start");
    });
  });

  it("gives someone signed in the More button on the FAQ instead of sign-in", async () => {
    const page = await open("/faq");
    expect(page.querySelector('[data-testid="nav-more"]')).not.toBeNull();
    expect(page.querySelector("button.sign-in")).toBeNull();
  });

  it.each([
    ["/faq#privacy", ["privacy"]],
    ["/faq#gone", []],
  ])("opens only the question named in %s", async (url, expected) => {
    expect(openQuestions(await open(url))).toEqual(expected);
  });

  it("has a different id for each question", () => {
    expect(new Set(FAQ.map((entry) => entry.id)).size).toBe(FAQ.length);
  });
});
