import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { environment } from "../../environments/environment";
import { CarersComponent } from "./carers.component";

const url = (path: string) => `${environment.apiBaseUrl}${path}`;
const FAILURE = { status: 500, statusText: "Server Error" };

describe("carers page", () => {
  let fixture: ComponentFixture<CarersComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CarersComponent);
    page = fixture.nativeElement as HTMLElement;
    http.expectOne(url("/me")).flush({ userId: "p", role: "patient" });
  });

  afterEach(() => vi.restoreAllMocks());

  const alert = () => page.querySelector('[role="alert"]')?.textContent ?? "";

  it("says the list could not be loaded, and tries again", () => {
    http.expectOne(url("/me/carers")).flush("nope", FAILURE);
    fixture.detectChanges();
    expect(alert()).toContain("could not be loaded");
    expect(page.textContent).not.toContain("No carers");

    page.querySelector<HTMLButtonElement>("button.action")!.click();
    http.expectOne(url("/me/carers")).flush([{ userId: "a", displayName: "Robin" }]);
    fixture.detectChanges();
    expect(page.textContent).toContain("Robin");
    expect(alert()).toBe("");
  });

  it("says when the code could not be made", () => {
    http.expectOne(url("/me/carers")).flush([]);
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>(".invite-button")!.click();
    http.expectOne(url("/invites")).flush("nope", FAILURE);
    fixture.detectChanges();
    expect(alert()).toContain("code could not be made");
    expect(page.querySelector<HTMLButtonElement>(".invite-button")!.disabled).toBe(false);
  });
});
