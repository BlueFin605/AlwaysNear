import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { FAQ } from "../faq/faq-entries";
import { LandingComponent } from "./landing.component";

describe("landing page", () => {
  let fixture: ComponentFixture<LandingComponent>;
  let page: HTMLElement;
  const beginLogin = vi.fn(async () => undefined);

  beforeEach(async () => {
    beginLogin.mockClear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { beginLogin } }],
    });
    fixture = TestBed.createComponent(LandingComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    page = fixture.nativeElement as HTMLElement;
  });

  it("says what the app does, how it works and who sees what", () => {
    expect(page.querySelectorAll(".features li")).toHaveLength(4);
    expect(page.querySelectorAll(".steps li")).toHaveLength(3);
    expect(page.querySelector(".privacy")?.textContent).toContain("is not saved");
  });

  it("tells a carer on an iPhone to add it to the Home Screen", () => {
    expect(page.querySelector(".iphone")?.textContent).toContain("Add to Home Screen");
  });

  it("answers the main questions and leads to the rest", () => {
    const shown = Array.from(page.querySelectorAll("details"), (entry) => entry.id);
    expect(shown).toEqual(FAQ.filter((entry) => entry.onLanding).map((entry) => entry.id));
    expect(shown.length).toBeLessThan(FAQ.length);
    expect(page.querySelector(".all-questions")?.getAttribute("href")).toBe("/faq");
  });

  it("starts sign-in from the top and the bottom", () => {
    const buttons = page.querySelectorAll<HTMLButtonElement>("button.sign-in");
    expect(buttons).toHaveLength(2);
    buttons.forEach((button) => button.click());
    expect(beginLogin).toHaveBeenCalledTimes(2);
  });

  it.each([
    [0, ".hero"],
    [1, ".closing"],
  ])("says so beside button %i when sign-in cannot start", async (index, section) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    beginLogin.mockRejectedValueOnce(new Error("no crypto"));
    page.querySelectorAll<HTMLButtonElement>("button.sign-in")[index].click();
    await fixture.whenStable();
    const alerts = page.querySelectorAll('[role="alert"]');
    expect(alerts).toHaveLength(1);
    expect(page.querySelector(`${section} [role="alert"]`)?.textContent).toContain("could not start");
  });

  it("shows a described and sized picture at the top and for each feature", () => {
    const pictures = Array.from(page.querySelectorAll("img"));
    expect(pictures).toHaveLength(5);
    for (const picture of pictures) {
      expect(picture.getAttribute("src")).toMatch(/^\/screens\/[a-z]+\.png$/);
      expect(picture.alt).not.toBe("");
      expect(picture.width).toBeGreaterThan(0);
      expect(picture.height).toBeGreaterThan(0);
    }
    expect(pictures.filter((picture) => picture.getAttribute("loading") !== "lazy")).toHaveLength(1);
  });
});
