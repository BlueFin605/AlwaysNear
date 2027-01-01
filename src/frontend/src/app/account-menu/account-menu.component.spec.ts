import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { Observable, of, throwError } from "rxjs";
import { environment } from "../../environments/environment";
import { ApiService } from "../api/api.service";
import { AuthService } from "../auth/auth.service";
import { testModeInterceptors, testModeProviders } from "../test-mode/test-mode.stand-in";
import { AccountMenuComponent } from "./account-menu.component";

describe("account menu", () => {
  let fixture: ComponentFixture<AccountMenuComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: "faq", children: [] }]), provideHttpClient(withInterceptors(testModeInterceptors)), ...testModeProviders],
    });
    fixture = TestBed.createComponent(AccountMenuComponent);
    element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  afterEach(() => element.remove());

  const trigger = (): HTMLButtonElement => element.querySelector<HTMLButtonElement>("button.trigger")!;
  const panel = (): Element | null => element.querySelector(".panel");

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await fixture.whenStable();
  }

  it("is closed until the button is pressed, and closes when pressed again", async () => {
    expect(panel()).toBeNull();
    expect(trigger().getAttribute("aria-expanded")).toBe("false");

    await click(trigger());
    expect(panel()).not.toBeNull();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");

    await click(trigger());
    expect(panel()).toBeNull();
  });

  it("lists who is signed in, then FAQ, then Sign out, then the version", async () => {
    await click(trigger());
    const items = Array.from(panel()!.children, (child) => child.textContent?.trim());
    expect(items).toEqual(["Alex Example", "FAQ", "Sign out", `v${environment.version}`]);
  });

  it("closes on an outside click but not on a click inside it", async () => {
    await click(trigger());
    await click(element.querySelector<HTMLElement>(".who")!);
    expect(panel()).not.toBeNull();

    await click(document.body);
    expect(panel()).toBeNull();
  });

  it("closes on Escape and puts focus back on the button", async () => {
    await click(trigger());
    element.querySelector<HTMLButtonElement>(".sign-out")!.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await fixture.whenStable();

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("leads to the FAQ and closes", async () => {
    await click(trigger());
    const link = panel()!.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("/faq");
    await click(link);
    expect(panel()).toBeNull();
  });

  it("signs out", async () => {
    const logout = vi.spyOn(TestBed.inject(AuthService), "logout").mockImplementation(() => undefined);
    await click(trigger());
    await click(element.querySelector<HTMLButtonElement>(".sign-out")!);
    expect(logout).toHaveBeenCalledOnce();
  });
});

describe("account menu without a name", () => {
  async function who(getMe: () => Observable<unknown>): Promise<string | undefined> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ApiService, useValue: { getMe } }, { provide: AuthService, useValue: {} }],
    });
    const fixture = TestBed.createComponent(AccountMenuComponent);
    fixture.autoDetectChanges();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>("button.trigger")!.click();
    await fixture.whenStable();
    return element.querySelector(".who")?.textContent?.trim();
  }

  it("says Signed in when the profile cannot be loaded", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await who(() => throwError(() => new Error("offline")))).toBe("Signed in");
    expect(log).toHaveBeenCalled();
  });

  it("says Signed in when the profile has no name", async () => {
    expect(await who(() => of({}))).toBe("Signed in");
  });
});
