import { TestBed } from "@angular/core/testing";
import { NotificationSetup } from "./notification-setup";
import { NotificationState, PushService, PushStatus } from "./push.service";

function setup(found: NotificationState, status: PushStatus = "ok") {
  const push = {
    lastFailure: null as string | null,
    currentState: vi.fn(async () => found),
    ensureSubscribed: vi.fn(async () => status),
  };
  TestBed.configureTestingModule({ providers: [{ provide: PushService, useValue: push }] });
  return { push, setup: TestBed.inject(NotificationSetup) };
}

describe("whether this device gets calls", () => {
  it("claims nothing until it has looked", () => {
    expect(setup("on").setup.state()).toBeNull();
  });

  it("is on when already allowed and subscribed, and registers the device again without being asked", async () => {
    const { push, setup: notifications } = setup("on");
    await notifications.refresh(false);
    expect(notifications.state()).toBe("on");
    expect(push.ensureSubscribed).toHaveBeenCalledOnce();
  });

  it("is off, not on, when the server cannot be told about the device", async () => {
    const { setup: notifications } = setup("on", "error");
    await notifications.refresh(false);
    expect(notifications.state()).toBe("off");
  });

  it.each(["blocked", "needs-install", "unsupported", "not-configured"] as const)("says %s and asks nothing", async (found) => {
    const { push, setup: notifications } = setup(found);
    await notifications.refresh(true);
    expect(notifications.state()).toBe(found);
    expect(push.ensureSubscribed).not.toHaveBeenCalled();
  });

  it("only asks for permission on load when told to", async () => {
    const quiet = setup("off");
    await quiet.setup.refresh(false);
    expect(quiet.setup.state()).toBe("off");
    expect(quiet.push.ensureSubscribed).not.toHaveBeenCalled();
    await quiet.setup.refresh(true);
    expect(quiet.push.ensureSubscribed).toHaveBeenCalledOnce();
    expect(quiet.setup.state()).toBe("on");
  });

  it("does not call a dismissed question blocked", async () => {
    const { setup: notifications } = setup("off", "denied");
    await notifications.enable();
    expect(notifications.state()).toBe("off");
  });

  it("says blocked when the answer was no", async () => {
    const { push, setup: notifications } = setup("blocked", "denied");
    await notifications.enable();
    expect(push.currentState).toHaveBeenCalled();
    expect(notifications.state()).toBe("blocked");
  });

  it("is off, with the reason, when setting up throws", async () => {
    const { push, setup: notifications } = setup("off");
    push.ensureSubscribed.mockRejectedValue(new Error("no storage"));
    await notifications.enable();
    expect(notifications.state()).toBe("off");
    expect(notifications.lastError()).toBe("no storage");
    expect(notifications.lastStatus()).toBe("error");
  });

  it("gives the reason, not an earlier status, when the device cannot be looked at", async () => {
    const { push, setup: notifications } = setup("off", "needs-install");
    await notifications.enable();
    push.currentState.mockRejectedValue(new Error("no service worker"));
    await notifications.refresh(false);
    expect(notifications.state()).toBe("off");
    expect([notifications.lastStatus(), notifications.lastError()]).toEqual(["error", "no service worker"]);
  });

  describe("on returning to the app", () => {
    const comeBack = async (): Promise<void> => {
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((done) => setTimeout(done));
    };

    afterEach(() => vi.restoreAllMocks());

    it("does not look before the state is known", async () => {
      const { push } = setup("on");
      await comeBack();
      expect(push.currentState).not.toHaveBeenCalled();
    });

    it.each([
      ["on", "blocked"],
      ["blocked", "on"],
    ] as const)("notices permission changed in the phone's settings, %s to %s", async (before, after) => {
      const { push, setup: notifications } = setup(before);
      await notifications.refresh(false);
      expect(notifications.state()).toBe(before);
      push.currentState.mockResolvedValue(after);
      await comeBack();
      expect(notifications.state()).toBe(after);
    });

    it("does not ask for permission, nor look while hidden", async () => {
      const { push, setup: notifications } = setup("off");
      await notifications.refresh(false);
      await comeBack();
      expect(push.ensureSubscribed).not.toHaveBeenCalled();
      expect(push.currentState).toHaveBeenCalledTimes(2);

      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      await comeBack();
      expect(push.currentState).toHaveBeenCalledTimes(2);
    });
  });
});
