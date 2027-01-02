import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { SwUpdate } from "@angular/service-worker";
import { Subject } from "rxjs";
import { environment } from "../../../environments/environment";
import { PatientCalls } from "../../patient/patient-calls";
import { AppUpdates, RELOAD_PAGE } from "./app-updates";
import { UpdateBar } from "./update-bar";

const CALL_URL = `${environment.apiBaseUrl}/call`;
const FAILURE = { status: 500, statusText: "Server Error" };

describe("updating while a call is on its way", () => {
  let fixture: ComponentFixture<UpdateBar>;
  let http: HttpTestingController;
  let calls: PatientCalls;
  let updates: AppUpdates;
  let activate: () => Promise<boolean>;
  const reload = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    reload.mockClear();
    activate = async () => true;
    const sw = {
      isEnabled: true,
      versionUpdates: new Subject<{ type: string }>(),
      unrecoverable: new Subject<object>(),
      checkForUpdate: async () => false,
      activateUpdate: () => activate(),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SwUpdate, useValue: sw },
        { provide: RELOAD_PAGE, useValue: reload },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    calls = TestBed.inject(PatientCalls);
    updates = TestBed.inject(AppUpdates);
    updates.start();
    sw.versionUpdates.next({ type: "VERSION_READY" });
    fixture = TestBed.createComponent(UpdateBar);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function offered(): boolean {
    fixture.detectChanges();
    return !!(fixture.nativeElement as HTMLElement).querySelector('[data-testid="update-bar"]');
  }

  const call = (label: string): void => calls.send({ kind: "water" }, label);

  it("hides the offer until the call is answered", () => {
    expect(offered()).toBe(true);
    call("Water");
    expect(offered()).toBe(false);
    http.expectOne(CALL_URL).flush({ delivered: 1, attempted: 1 });
    expect(offered()).toBe(true);
  });

  it("brings it back after a failed call", () => {
    call("Water");
    http.expectOne(CALL_URL).flush("nope", FAILURE);
    expect(offered()).toBe(true);
  });

  it("brings it back after a call that gets no answer", () => {
    call("Water");
    http.expectOne(CALL_URL);
    vi.advanceTimersByTime(19_000);
    expect(offered()).toBe(false);
    vi.advanceTimersByTime(1_000);
    expect(offered()).toBe(true);
  });

  it("keeps it hidden until both of two calls are answered", () => {
    call("Water");
    call("Snack");
    const [first, second] = http.match(CALL_URL);
    second.flush({ delivered: 1, attempted: 1 });
    expect(offered()).toBe(false);
    first.flush("nope", FAILURE);
    expect(offered()).toBe(true);
  });

  it("does not reload while a call is on its way, whoever asks", async () => {
    call("Water");
    await updates.update();
    expect(reload).not.toHaveBeenCalled();
    http.expectOne(CALL_URL).flush({ delivered: 1, attempted: 1 });
    await updates.update();
    expect(reload).toHaveBeenCalledOnce();
  });

  it("does not reload when a call starts while the new version is being switched to", async () => {
    let switched: (done: boolean) => void = () => undefined;
    activate = () => new Promise((resolve) => (switched = resolve));
    const updating = updates.update();
    call("Water");
    switched(true);
    await updating;
    expect(reload).not.toHaveBeenCalled();
    expect(updates.ready()).toBe(true);
  });
});
