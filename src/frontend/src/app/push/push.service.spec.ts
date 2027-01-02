import { TestBed } from "@angular/core/testing";
import { SwPush } from "@angular/service-worker";
import { BehaviorSubject, of, throwError } from "rxjs";
import { environment } from "../../environments/environment";
import { ApiService } from "../api/api.service";
import { PushService } from "./push.service";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
const SUBSCRIPTION = { toJSON: () => ({ endpoint: "https://push.example/1", keys: { p256dh: "key", auth: "secret" } }) };

describe("the real push service", () => {
  const realKey = environment.vapidPublicKey;
  const subscription = new BehaviorSubject<object | null>(null);
  const swPush = { isEnabled: true, subscription, requestSubscription: vi.fn() };
  const api = { registerSubscription: vi.fn() };
  let push: PushService;

  beforeEach(() => {
    localStorage.clear();
    environment.vapidPublicKey = "test-vapid-key";
    swPush.isEnabled = true;
    swPush.requestSubscription.mockReset().mockResolvedValue(SUBSCRIPTION);
    api.registerSubscription.mockReset().mockReturnValue(of(undefined));
    subscription.next(null);
    // What a browser that can receive pushes has, and jsdom does not.
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: {} });
    vi.stubGlobal("PushManager", class {});
    permission("default");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: SwPush, useValue: swPush },
        { provide: ApiService, useValue: api },
      ],
    });
    push = TestBed.inject(PushService);
  });

  afterEach(() => {
    environment.vapidPublicKey = realKey;
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
    delete (navigator as { standalone?: boolean }).standalone;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function permission(value: NotificationPermission): void {
    vi.stubGlobal("Notification", { permission: value });
  }

  function onIphone(): void {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE);
  }

  describe("what the device does now", () => {
    it("is on when allowed and subscribed", async () => {
      permission("granted");
      subscription.next(SUBSCRIPTION);
      expect(await push.currentState()).toBe("on");
    });

    it("is off when allowed but not subscribed", async () => {
      permission("granted");
      expect(await push.currentState()).toBe("off");
    });

    it("is blocked when refused, even with an old subscription", async () => {
      permission("denied");
      subscription.next(SUBSCRIPTION);
      expect(await push.currentState()).toBe("blocked");
    });

    it("is off when not yet asked, without asking", async () => {
      subscription.next(SUBSCRIPTION);
      expect(await push.currentState()).toBe("off");
      expect(swPush.requestSubscription).not.toHaveBeenCalled();
    });

    it("needs installing on an iPhone in the browser", async () => {
      onIphone();
      expect(await push.currentState()).toBe("needs-install");
      expect(await push.ensureSubscribed()).toBe("needs-install");
      expect(swPush.requestSubscription).not.toHaveBeenCalled();
    });

    it("needs no installing on an iPhone opened from the Home Screen", async () => {
      onIphone();
      Object.defineProperty(navigator, "standalone", { configurable: true, value: true });
      expect(await push.currentState()).toBe("off");
    });

    it.each([
      ["no service worker", () => delete (navigator as { serviceWorker?: unknown }).serviceWorker],
      ["no PushManager", () => delete (window as { PushManager?: unknown }).PushManager],
      ["the service worker off", () => (swPush.isEnabled = false)],
    ])("is unsupported with %s", async (_, take) => {
      permission("granted");
      subscription.next(SUBSCRIPTION);
      take();
      expect(await push.currentState()).toBe("unsupported");
      expect(await push.ensureSubscribed()).toBe("unsupported");
    });

    it("is not configured without the server's key", async () => {
      environment.vapidPublicKey = "PLACEHOLDER_VAPID_PUBLIC_KEY";
      expect(await push.currentState()).toBe("not-configured");
      expect(await push.ensureSubscribed()).toBe("not-configured");
      expect(swPush.requestSubscription).not.toHaveBeenCalled();
    });
  });

  describe("subscribing", () => {
    it("registers the device, and keeps its id for next time", async () => {
      expect(await push.ensureSubscribed()).toBe("ok");
      expect(await push.ensureSubscribed()).toBe("ok");
      expect(swPush.requestSubscription).toHaveBeenCalledWith({ serverPublicKey: "test-vapid-key" });
      const [first, second] = api.registerSubscription.mock.calls.map(([sent]) => sent);
      expect(first).toEqual({
        deviceId: expect.any(String),
        endpoint: "https://push.example/1",
        keys: { p256dh: "key", auth: "secret" },
        userAgent: navigator.userAgent,
      });
      expect(second.deviceId).toBe(first.deviceId);
    });

    it("says error, and why, when the server cannot be told", async () => {
      api.registerSubscription.mockReturnValue(throwError(() => new Error("offline")));
      expect(await push.ensureSubscribed()).toBe("error");
      expect(push.lastFailure).toBe("offline");
    });

    it("says error when the subscription has no keys", async () => {
      swPush.requestSubscription.mockResolvedValue({ toJSON: () => ({ endpoint: "https://push.example/1" }) });
      expect(await push.ensureSubscribed()).toBe("error");
      expect(push.lastFailure).toContain("missing required fields");
      expect(api.registerSubscription).not.toHaveBeenCalled();
    });

    it("says denied when permission is not given", async () => {
      swPush.requestSubscription.mockRejectedValue(Object.assign(new Error("no"), { name: "NotAllowedError" }));
      expect(await push.ensureSubscribed()).toBe("denied");
    });
  });
});
