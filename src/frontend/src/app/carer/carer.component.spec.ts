import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { SwPush } from "@angular/service-worker";
import { NEVER } from "rxjs";
import { environment } from "../../environments/environment";
import { PushService } from "../push/push.service";
import { CarerComponent } from "./carer.component";

const url = (path: string) => `${environment.apiBaseUrl}${path}`;
const FAILURE = { status: 500, statusText: "Server Error" };

describe("carer screen", () => {
  let fixture: ComponentFixture<CarerComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;
  let push: { lastFailure: string | null; currentState: () => Promise<string>; ensureSubscribed: () => Promise<string> };

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    push = { lastFailure: null, currentState: async () => "off", ensureSubscribed: async () => "denied" };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SwPush, useValue: { messages: NEVER, notificationClicks: NEVER } },
        { provide: PushService, useValue: push },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CarerComponent);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  it("asks for no code until it knows whether this carer is linked", () => {
    expect(page.querySelector("input")).toBeNull();

    http.expectOne(url("/me")).flush("nope", FAILURE);
    fixture.detectChanges();
    expect(page.querySelector("input")).toBeNull();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");

    page.querySelector<HTMLButtonElement>("button.retry")!.click();
    http.expectOne(url("/me")).flush({ userId: "c", role: "carer" });
    fixture.detectChanges();
    expect(page.querySelector("input")).not.toBeNull();
  });

  it("says why when notifications could not be set up", async () => {
    push.ensureSubscribed = async () => "error";
    push.lastFailure = "push service is down";
    http.expectOne(url("/me")).flush({ userId: "c", role: "carer", linkedPatientId: "p" });
    await fixture.whenStable();
    fixture.detectChanges();
    const warning = page.querySelector(".warning")?.textContent;
    expect(warning).toContain("This phone will not get calls.");
    expect(warning).toContain("Notifications could not be set up: push service is down");
  });

  it("warns when the server cannot send notifications", async () => {
    push.currentState = async () => "not-configured";
    http.expectOne(url("/me")).flush({ userId: "c", role: "carer", linkedPatientId: "p" });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.querySelector(".warning")?.textContent).toContain("aren't set up on the server yet");
  });

  it("stays linked when the profile cannot be reloaded after linking", () => {
    http.expectOne(url("/me")).flush({ userId: "c", role: "carer" });
    fixture.componentInstance.code.set("TEST23");
    fixture.componentInstance.accept();
    http.expectOne(url("/invites/TEST23/accept")).flush({ linkedPatientId: "p" });
    http.expectOne(url("/me")).flush("nope", FAILURE);
    fixture.detectChanges();
    expect(page.textContent).toContain("Linked.");
    expect(page.querySelector("input")).toBeNull();
  });
});
