import { Injectable, computed, inject, signal } from "@angular/core";
import { finalize, timeout } from "rxjs";
import { ApiService, CallRequest, CallResult } from "../api/api.service";

const CALL_TIMEOUT_MS = 20_000;

export type CallState =
  | { step: "idle" }
  | { step: "sending" }
  | { step: "failed" }
  | { step: "answered"; result: CallResult };

/**
 * The calls sent and what came of them. Kept outside the patient screen, so a warning is still there after looking at
 * another page, and a call answered meanwhile is not lost.
 */
@Injectable({ providedIn: "root" })
export class PatientCalls {
  private api = inject(ApiService);

  readonly state = signal<CallState>({ step: "idle" });
  readonly lastResult = computed<CallResult | null>(() => {
    const state = this.state();
    return state.step === "answered" ? state.result : null;
  });
  /** Buttons whose last call did not get through. */
  readonly notReached = signal<string[]>([]);
  private pending = signal(0);
  readonly sending = computed(() => this.pending() > 0);

  private latestCall = 0;
  private latestFor = new Map<string, number>();

  /** Call on leaving the patient screen. Seen again later, an old success would look like a call just sent. */
  forgetSuccess(): void {
    if ((this.lastResult()?.delivered ?? 0) > 0) this.state.set({ step: "idle" });
  }

  // Every press is sent. The screen follows the latest one, and a button that did
  // not get through stays named until it is pressed again.
  send(request: CallRequest, label: string): void {
    const id = ++this.latestCall;
    this.latestFor.set(label, id);
    this.notReached.update((labels) => labels.filter((l) => l !== label));

    const show = (state: CallState) => {
      const missed = state.step === "failed" || (state.step === "answered" && state.result.delivered === 0);
      // An older call for the same button says nothing: the newer one will.
      if (missed && this.latestFor.get(label) === id) this.notReached.update((labels) => [...labels, label]);
      if (id === this.latestCall) this.state.set(state);
    };
    show({ step: "sending" });
    this.pending.update((n) => n + 1);
    this.api
      .call(request)
      .pipe(
        timeout(CALL_TIMEOUT_MS),
        finalize(() => this.pending.update((n) => n - 1)),
      )
      .subscribe({
        next: (result) => show({ step: "answered", result }),
        error: (err) => {
          console.error("call failed", err);
          show({ step: "failed" });
        },
      });
  }
}
