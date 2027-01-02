import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { environment } from "../../environments/environment";
import { AuthService } from "../auth/auth.service";
import { LastPlace } from "../core/last-place";
import { MoreComponent } from "./more.component";

const ME = `${environment.apiBaseUrl}/me`;

describe("More when the profile cannot be loaded", () => {
  let fixture: ComponentFixture<MoreComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { idToken: () => undefined } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => vi.restoreAllMocks());

  function open(last: LastPlace["path"]): void {
    TestBed.inject(LastPlace).path = last;
    fixture = TestBed.createComponent(MoreComponent);
    page = fixture.nativeElement as HTMLElement;
    http.expectOne(ME).flush("nope", { status: 500, statusText: "Server Error" });
    fixture.detectChanges();
  }

  const carers = () => page.querySelector('[data-testid="nav-carers"]');
  const back = () => page.querySelector(".back")?.getAttribute("href");

  it("says so when it cannot tell who this is, and tries again", () => {
    open(null);
    expect(page.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");
    expect(page.querySelector(".who")?.textContent).toBe("Signed in");
    expect(back()).toBe("/");
    expect(page.querySelector('[data-testid="sign-out"]')).not.toBeNull();

    page.querySelector<HTMLButtonElement>("button.retry")!.click();
    http.expectOne(ME).flush({ userId: "p", role: "patient" });
    fixture.detectChanges();
    expect(carers()).not.toBeNull();
    expect(page.querySelector('[role="alert"]')?.textContent?.trim()).toBe("");
  });

  it.each([
    ["/patient", true],
    ["/carer", false],
  ] as const)("goes by the screen last shown, %s", (last, patient) => {
    open(last);
    expect(!!carers()).toBe(patient);
    expect(back()).toBe(last);
    expect(page.querySelector("button.retry")).toBeNull();
  });
});
