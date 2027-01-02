import { DestroyRef, Injectable, inject, signal } from "@angular/core";
import { NotificationState, PushService, PushStatus } from "./push.service";

/** Whether this device gets calls, shared by the carer screen and Settings. */
@Injectable({ providedIn: "root" })
export class NotificationSetup {
  private push = inject(PushService);

  /** null while it is not known. Neither on nor off may be claimed then. */
  readonly state = signal<NotificationState | null>(null);
  readonly busy = signal(false);
  readonly attempts = signal(0);
  readonly lastStatus = signal<PushStatus | null>(null);
  readonly lastError = signal<string | null>(null);

  private inFlight: Promise<void> | null = null;

  constructor() {
    // Permission can be changed in the phone's settings while the app is in the background.
    const onReturn = (): void => {
      if (document.visibilityState === "visible" && this.state() !== null) void this.refresh(false);
    };
    document.addEventListener("visibilitychange", onReturn);
    inject(DestroyRef).onDestroy(() => document.removeEventListener("visibilitychange", onReturn));
  }

  /** Looks at the real state. With ask, also asks for permission if it has not been given. */
  async refresh(ask: boolean): Promise<void> {
    if (this.inFlight) return this.inFlight;
    let found: NotificationState;
    try {
      found = await this.push.currentState();
    } catch (err) {
      this.lastError.set(message(err));
      this.state.set("off");
      return;
    }
    // Already on still registers again, in case the server has forgotten this device.
    if (found !== "on") this.state.set(found);
    if (found === "on" || (ask && found === "off")) await this.enable();
  }

  enable(): Promise<void> {
    this.inFlight ??= this.subscribe().finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  private async subscribe(): Promise<void> {
    this.attempts.update((n) => n + 1);
    this.lastError.set(null);
    this.busy.set(true);
    try {
      const status = await this.push.ensureSubscribed();
      this.lastStatus.set(status);
      this.lastError.set(status === "error" ? this.push.lastFailure : null);
      if (status === "ok") this.state.set("on");
      else if (status === "error") this.state.set("off");
      // A question that was only closed, or never shown, is not a block.
      else if (status === "denied") this.state.set((await this.push.currentState()) === "off" ? "off" : "blocked");
      else this.state.set(status);
    } catch (err) {
      this.lastError.set(message(err));
      this.state.set("off");
    } finally {
      this.busy.set(false);
    }
  }
}

function message(err: unknown): string {
  return (err as Error)?.message ?? String(err);
}
