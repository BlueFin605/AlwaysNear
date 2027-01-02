import { TestBed } from "@angular/core/testing";
import { SwUpdate } from "@angular/service-worker";
import { Subject } from "rxjs";
import { PatientCalls } from "../../patient/patient-calls";
import { AppUpdates, RELOAD_PAGE } from "./app-updates";

function setup(over: object = {}) {
  const sw = {
    isEnabled: true,
    versionUpdates: new Subject<{ type: string }>(),
    unrecoverable: new Subject<object>(),
    checkForUpdate: vi.fn(async () => false),
    activateUpdate: vi.fn(async () => true),
    ...over,
  };
  const reload = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: SwUpdate, useValue: sw },
      { provide: RELOAD_PAGE, useValue: reload },
      { provide: PatientCalls, useValue: { sending: () => false } },
    ],
  });
  const updates = TestBed.inject(AppUpdates);
  updates.start();
  return { sw, reload, updates };
}

describe("new versions", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("offers a new version once it is downloaded, and never reloads or asks with a dialog", () => {
    const confirm = vi.spyOn(window, "confirm");
    const { sw, reload, updates } = setup();
    sw.versionUpdates.next({ type: "VERSION_DETECTED" });
    expect(updates.offered()).toBe(false);
    sw.versionUpdates.next({ type: "VERSION_READY" });
    expect(updates.offered()).toBe(true);
    expect(sw.activateUpdate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("switches to it and reloads when asked, even when switching fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sw, reload, updates } = setup();
    await updates.update();
    expect(sw.activateUpdate).toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    sw.activateUpdate.mockRejectedValue(new Error("x"));
    await updates.update();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("stays quiet after Later, until another version comes out", () => {
    const { sw, updates } = setup();
    sw.versionUpdates.next({ type: "VERSION_READY" });
    updates.later();
    expect([updates.offered(), updates.ready()]).toEqual([false, true]);
    sw.versionUpdates.next({ type: "VERSION_READY" });
    expect(updates.offered()).toBe(true);
  });

  it("looks on opening, on returning to the app, and every four hours", () => {
    vi.useFakeTimers();
    const { sw } = setup();
    expect(sw.checkForUpdate).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(sw.checkForUpdate).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(4 * 60 * 60 * 1000);
    expect(sw.checkForUpdate).toHaveBeenCalledTimes(3);
  });

  it("offers a reload, without doing it, when the app can no longer run from its own files", () => {
    const { sw, reload, updates } = setup();
    sw.unrecoverable.next({});
    expect(updates.offered()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it("says it is up to date only when the site was really reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sw, updates } = setup();
    await expect(updates.check()).rejects.toThrow("could not be checked for");
    sw.checkForUpdate.mockImplementation(async () => {
      sw.versionUpdates.next({ type: "NO_NEW_VERSION_DETECTED" });
      return false;
    });
    expect(await updates.check()).toBe(false);
  });

  it("does nothing without a service worker", async () => {
    const { sw, updates } = setup({ isEnabled: false });
    expect(await updates.check()).toBe(false);
    expect(sw.checkForUpdate).not.toHaveBeenCalled();
  });
});
