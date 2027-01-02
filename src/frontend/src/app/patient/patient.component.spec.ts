import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { environment } from "../../environments/environment";
import { AuthService } from "../auth/auth.service";
import { PatientComponent } from "./patient.component";

const CALL_URL = `${environment.apiBaseUrl}/call`;

describe("patient calls", () => {
  let fixture: ComponentFixture<PatientComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { idToken: () => undefined, logout: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PatientComponent);
    page = fixture.nativeElement as HTMLElement;
    http.expectOne(`${environment.apiBaseUrl}/me/carers`).flush([]);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function press(index = 0): void {
    const button = page.querySelectorAll<HTMLButtonElement>("button.call")[index];
    button.dispatchEvent(new PointerEvent("pointerdown"));
    button.dispatchEvent(new PointerEvent("pointerup"));
    fixture.detectChanges();
  }

  function reopen(): void {
    fixture = TestBed.createComponent(PatientComponent);
    page = fixture.nativeElement as HTMLElement;
    http.expectOne(`${environment.apiBaseUrl}/me/carers`).flush([]);
    fixture.detectChanges();
  }

  const status = () => page.querySelector('[role="status"]')?.textContent?.trim() ?? "";
  const alert = () => page.querySelector('[role="alert"]')?.textContent?.trim() ?? "";

  function answer(delivered: number, attempted: number): void {
    http.expectOne(CALL_URL).flush({ delivered, attempted });
    fixture.detectChanges();
  }

  function fail(): void {
    http.expectOne(CALL_URL).flush("nope", { status: 500, statusText: "Server Error" });
    fixture.detectChanges();
  }

  it("says it is sending until the answer arrives", () => {
    press();
    expect(status()).toBe("Sending…");
    answer(2, 2);
    expect(status()).toBe("Sent to 2 / 2 device(s)");
    expect(alert()).toBe("");
  });

  it("says a failed call may not have been sent", () => {
    press();
    fail();
    expect(alert()).toContain("may not have reached anyone");
    expect(status()).toBe("");
  });

  it("removes an earlier success message when the next call starts", () => {
    press();
    answer(1, 1);
    press();
    expect(status()).toBe("Sending…");
    fail();
    expect(page.textContent).not.toContain("Sent to");
  });

  it("warns when the call reached no device", () => {
    press();
    answer(0, 0);
    expect(alert()).toContain("Your call for Water may not have reached anyone");
    expect(status()).toBe("");
  });

  it("gives up on a call that gets no answer", () => {
    press();
    const request = http.expectOne(CALL_URL);
    vi.advanceTimersByTime(20_000);
    fixture.detectChanges();
    expect(request.cancelled).toBe(true);
    expect(alert()).toContain("may not have reached anyone");
  });

  it("still warns about an earlier call that failed after a later press", () => {
    press(0);
    const water = http.expectOne(CALL_URL);
    press(2);
    const snack = http.expectOne(CALL_URL);
    water.flush("nope", { status: 500, statusText: "Server Error" });
    snack.flush({ delivered: 1, attempted: 1 });
    fixture.detectChanges();
    expect(alert()).toContain("Your call for Water");
    expect(status()).toBe("Sent to 1 / 1 device(s)");
  });

  it("warns about an earlier call that reached no device", () => {
    press(0);
    const water = http.expectOne(CALL_URL);
    press(2);
    water.flush({ delivered: 0, attempted: 0 });
    answer(1, 1);
    expect(alert()).toContain("Your call for Water");
  });

  it("reports every earlier call that failed, not only the last", () => {
    press(0);
    const water = http.expectOne(CALL_URL);
    press(1);
    const tea = http.expectOne(CALL_URL);
    press(2);
    const failure = { status: 500, statusText: "Server Error" };
    water.flush("nope", failure);
    tea.flush("nope", failure);
    answer(1, 1);
    expect(alert()).toContain("Water");
    expect(alert()).toContain("Tea / Coffee");
  });

  it("keeps the earlier warning until the same button is pressed again", () => {
    press(0);
    const water = http.expectOne(CALL_URL);
    press(2);
    water.flush("nope", { status: 500, statusText: "Server Error" });
    answer(1, 1);
    press(1);
    expect(alert()).toContain("Water");
    answer(1, 1);
    press(0);
    expect(alert()).toBe("");
    answer(1, 1);
  });

  it("keeps the announcement areas on screen before there is anything to say", () => {
    expect(page.querySelector('[role="status"]')).not.toBeNull();
    expect(page.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("keeps a failure already on screen when another button is pressed", () => {
    press(0);
    fail();
    press(2);
    answer(1, 1);
    expect(alert()).toContain("Your call for Water");
  });

  it("says nothing about an older call once the same button was pressed again", () => {
    press(0);
    const first = http.expectOne(CALL_URL);
    press(0);
    first.flush("nope", { status: 500, statusText: "Server Error" });
    answer(1, 1);
    expect(alert()).toBe("");
  });

  it("names every button that did not get through in one warning", () => {
    press(0);
    fail();
    press(1);
    fail();
    expect(page.querySelectorAll('[role="alert"] p')).toHaveLength(1);
    expect(alert()).toContain("Your call for Water, Tea / Coffee may not have reached anyone");
  });

  it("keeps a warning and a pending call when the patient leaves the screen and comes back", () => {
    press(0);
    fail();
    press(2);
    const snack = http.expectOne(CALL_URL);
    fixture.destroy();
    snack.flush("nope", { status: 500, statusText: "Server Error" });
    reopen();
    expect(alert()).toContain("Water, Snack");
  });

  it("does not show an old success again, which would look like a call just sent", () => {
    press();
    answer(2, 2);
    fixture.destroy();
    reopen();
    expect(status()).toBe("");
  });

  it("shows a call that was answered while the patient was on another page", () => {
    press();
    const call = http.expectOne(CALL_URL);
    fixture.destroy();
    call.flush({ delivered: 1, attempted: 1 });
    reopen();
    expect(status()).toBe("Sent to 1 / 1 device(s)");
  });

  it("shows the latest press, not a slower earlier one", () => {
    press();
    const first = http.expectOne(CALL_URL);
    press();
    const second = http.expectOne(CALL_URL);
    second.flush("nope", { status: 500, statusText: "Server Error" });
    // The earlier call is still live: flush throws on a cancelled request.
    first.flush({ delivered: 1, attempted: 1 });
    fixture.detectChanges();
    expect(alert()).toContain("may not have reached anyone");
    expect(status()).toBe("");
  });
});

describe("patient with no carers", () => {
  let fixture: ComponentFixture<PatientComponent>;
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
    fixture = TestBed.createComponent(PatientComponent);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  const list = () => http.expectOne(`${environment.apiBaseUrl}/me/carers`);
  const line = () => page.querySelector(".no-carers");

  it("says calls reach nobody yet, below the buttons, with a way to add a carer", () => {
    expect(line()).toBeNull();
    list().flush([]);
    fixture.detectChanges();
    expect(line()?.textContent).toContain("calls reach nobody yet");
    expect(line()?.querySelector("a")?.getAttribute("href")).toBe("/carers");
    const lastButton = page.querySelectorAll("button.call")[4];
    expect(lastButton.compareDocumentPosition(line()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  function comeBack(): void {
    document.dispatchEvent(new Event("visibilitychange"));
    fixture.detectChanges();
  }

  it("looks again on returning to the app, and drops the line once a carer has linked", () => {
    list().flush([]);
    comeBack();
    list().flush([{ userId: "a", displayName: "Robin" }]);
    fixture.detectChanges();
    expect(line()).toBeNull();
    comeBack();
    http.expectNone(`${environment.apiBaseUrl}/me/carers`);
  });

  it("says nothing when there is a carer", () => {
    list().flush([{ userId: "a", displayName: "Robin" }]);
    fixture.detectChanges();
    expect(line()).toBeNull();
  });

  it("looks again on returning to the app when the list could not be loaded", () => {
    list().flush("nope", { status: 500, statusText: "Server Error" });
    comeBack();
    list().flush([]);
    fixture.detectChanges();
    expect(line()).not.toBeNull();
  });

  it("does not claim there are none when the list fails to load", () => {
    list().flush("nope", { status: 500, statusText: "Server Error" });
    fixture.detectChanges();
    expect(line()).toBeNull();
    expect(page.textContent).not.toContain("reach nobody");
  });
});
