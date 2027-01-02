import { Component, OnDestroy, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ApiService, CallRequest, CarerSummary } from "../api/api.service";
import { LastPlace } from "../core/last-place";
import { UpdateBar } from "../core/updates/update-bar";
import { MoreButtonComponent } from "../more/more-button.component";
import { PatientCalls } from "./patient-calls";

interface ButtonDef {
  kind: string;
  label: string;
  emoji: string;
}

type Severity = NonNullable<CallRequest["severity"]>;

const BUTTONS: ButtonDef[] = [
  { kind: "water", label: "Water", emoji: "💧" },
  { kind: "tea-coffee", label: "Tea / Coffee", emoji: "☕" },
  { kind: "snack", label: "Snack", emoji: "🍪" },
  { kind: "medication", label: "Medication", emoji: "💊" },
  { kind: "just-need-you", label: "Just need you here", emoji: "💛" },
];

const SEVERITY_RANK: Record<Severity, number> = { mild: 1, moderate: 2, urgent: 3 };
const NEEDLE_DEG: Record<Severity, number> = { mild: -60, moderate: 0, urgent: 60 };
const HOLD_MODERATE_MS = 700;
const HOLD_URGENT_MS = 1500;
@Component({
  selector: "app-patient",
  standalone: true,
  imports: [RouterLink, MoreButtonComponent, UpdateBar],
  template: `
    <div class="wrap">
      <div class="call-screen">
        <header>
          <h1>AlwaysNear</h1>
          <app-more-button />
        </header>

        <section class="dial" aria-label="Urgency dial">
          <svg viewBox="0 0 240 140" class="dial-svg">
            <path
              d="M 30 120 A 90 90 0 0 1 75 42 L 90 68 A 60 60 0 0 0 60 120 Z"
              class="seg seg-mild"
              [class.active]="displayedSeverity() === 'mild'"
              (click)="setSeverity('mild')"
            />
            <path
              d="M 75 42 A 90 90 0 0 1 165 42 L 150 68 A 60 60 0 0 0 90 68 Z"
              class="seg seg-moderate"
              [class.active]="displayedSeverity() === 'moderate'"
              (click)="setSeverity('moderate')"
            />
            <path
              d="M 165 42 A 90 90 0 0 1 210 120 L 180 120 A 60 60 0 0 0 150 68 Z"
              class="seg seg-urgent"
              [class.active]="displayedSeverity() === 'urgent'"
              (click)="setSeverity('urgent')"
            />
            <g class="needle" [style.transform]="'rotate(' + needleDeg() + 'deg)'">
              <line x1="120" y1="120" x2="120" y2="40" class="needle-line" />
            </g>
            <circle cx="120" cy="120" r="8" class="pivot" />
          </svg>
          <p class="dial-label">{{ displayedSeverity() }}</p>
        </section>

        <section class="buttons">
          @for (b of buttons; track b.kind) {
            <button
              class="call"
              (pointerdown)="onDown(b, $event)"
              (pointerup)="onUp(b)"
              (pointercancel)="onCancel(b)"
              (pointerleave)="onCancel(b)"
            >
              <span class="emoji">{{ b.emoji }}</span>
              <span class="label">{{ b.label }}</span>
            </button>
          }
        </section>

        <!-- A fixed space below the buttons, so a message never covers or moves one.
             Both areas are always present, so screen readers announce what appears in them. -->
        <div class="news">
          <div role="status">
            @if (calls.state().step === "sending") {
              <p class="message">Sending…</p>
            }
            @if (calls.lastResult(); as result) {
              @if (result.delivered > 0) {
                <p class="message">Sent to {{ result.delivered }} / {{ result.attempted }} device(s)</p>
              }
            }
          </div>
          <div role="alert">
            @if (calls.notReached().length) {
              <p class="message warning">
                Your call for {{ calls.notReached().join(", ") }} may not have reached anyone. Press again, or phone your carer.
              </p>
            }
          </div>
          <div role="status">
            @if (noCarers()) {
              <p class="message no-carers">
                No carers linked, so your calls reach nobody yet. <a routerLink="/carers">Add a carer</a>
              </p>
            }
          </div>
          <!-- Last, so a call message is never pushed out of sight by it. -->
          <app-update-bar />
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .wrap {
        max-width: 480px;
        margin: 0 auto;
        padding: 1.5rem;
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
      }
      h1 {
        margin: 0;
      }
      .call-screen {
        display: flex;
        flex-direction: column;
        /* One phone screen, so the message below the buttons is always in view. */
        height: calc(100dvh - 3rem);
        /* A screen too short for it all scrolls, rather than overlapping. */
        min-height: 38rem;
      }
      .dial {
        margin: 0 0 0.75rem;
        text-align: center;
      }
      .dial-svg {
        width: 100%;
        max-width: 160px;
        height: auto;
        display: block;
        margin: 0 auto;
        touch-action: manipulation;
      }
      .seg {
        cursor: pointer;
        stroke: rgba(0, 0, 0, 0.25);
        stroke-width: 1;
        opacity: 0.55;
        transition: opacity 120ms ease;
      }
      .seg.active {
        opacity: 1;
      }
      .seg-mild {
        fill: #2a6;
      }
      .seg-moderate {
        fill: #c84;
      }
      .seg-urgent {
        fill: #c33;
      }
      .pivot {
        fill: #fff;
      }
      .needle {
        transform-box: view-box;
        transform-origin: 120px 120px;
        transition: transform 180ms ease;
      }
      .needle-line {
        stroke: #fff;
        stroke-width: 4;
        stroke-linecap: round;
      }
      .dial-label {
        margin: 0.25rem 0 0;
        font-size: 1.1rem;
        text-transform: uppercase;
        letter-spacing: 0.15rem;
      }
      .buttons {
        /* Takes what is left over: five buttons of 3rem at least, 6rem at most. */
        flex: 1 1 0;
        min-height: 16.5rem;
        max-height: 31.5rem;
        display: grid;
        grid-auto-rows: 1fr;
        gap: 0.375rem;
      }
      .call {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0 1.5rem;
        font-size: 1.3rem;
        border: 2px solid #fff;
        background: rgba(255, 255, 255, 0.06);
        color: #fff;
        border-radius: 14px;
        text-align: left;
        touch-action: manipulation;
      }
      .call:active {
        background: rgba(255, 255, 255, 0.2);
      }
      .emoji {
        font-size: 1.6rem;
      }
      /* A fixed height, so a message appearing moves nothing. A longer one scrolls. */
      .news {
        height: 9rem;
        flex-shrink: 0;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        justify-content: safe flex-end;
      }
      .message {
        margin: 0.375rem 0 0;
        padding: 0.375rem 0.75rem;
        border-radius: 8px;
        background: #06275e;
        text-align: center;
        font-size: 0.95rem;
      }
      .warning {
        background: #b3261e;
        font-weight: 600;
        font-size: 1rem;
      }
      .no-carers {
        border: 2px solid #ffd27a;
        font-weight: 600;
      }
      .no-carers a {
        display: inline-flex;
        align-items: center;
        min-height: 48px;
        padding: 0 0.5rem;
      }
    `,
  ],
})
export class PatientComponent implements OnDestroy {
  private api = inject(ApiService);
  readonly calls = inject(PatientCalls);

  buttons = BUTTONS;

  /** null until the list has loaded, so a failure never reads as "no carers". */
  carers = signal<CarerSummary[] | null>(null);
  noCarers = computed(() => this.carers()?.length === 0);

  severity = signal<Severity>("mild");
  holdOverride = signal<Severity | null>(null);
  displayedSeverity = computed<Severity>(() => this.holdOverride() ?? this.severity());
  needleDeg = computed<number>(() => NEEDLE_DEG[this.displayedSeverity()]);

  private downAt = new Map<string, number>();
  private activeButton: string | null = null;

  private pollHandle: ReturnType<typeof setInterval> | null = null;

  // A carer may link while this screen is open in the background, and the first try may have failed.
  private onReturn = (): void => {
    if (document.visibilityState === "visible" && !this.carers()?.length) this.refreshCarers();
  };

  constructor() {
    inject(LastPlace).path = "/patient";
    document.addEventListener("visibilitychange", this.onReturn);
    this.refreshCarers();
  }

  ngOnDestroy(): void {
    document.removeEventListener("visibilitychange", this.onReturn);
    this.clearPoll();
    this.calls.forgetSuccess();
  }

  setSeverity(s: Severity): void {
    this.severity.set(s);
  }

  onDown(b: ButtonDef, ev: PointerEvent): void {
    (ev.currentTarget as Element | null)?.setPointerCapture?.(ev.pointerId);
    this.downAt.set(b.kind, performance.now());
    this.activeButton = b.kind;
    if (this.pollHandle === null) {
      this.pollHandle = setInterval(() => this.updateHold(), 80);
    }
    this.updateHold();
  }

  onUp(b: ButtonDef): void {
    const started = this.downAt.get(b.kind);
    if (started === undefined) return;
    this.downAt.delete(b.kind);
    this.clearPoll();

    const sev = this.displayedSeverity();
    this.holdOverride.set(null);
    this.activeButton = null;

    this.calls.send({ kind: b.kind, severity: sev }, b.label);
  }

  onCancel(b: ButtonDef): void {
    if (!this.downAt.has(b.kind)) return;
    this.downAt.delete(b.kind);
    this.clearPoll();
    this.holdOverride.set(null);
    this.activeButton = null;
  }

  private updateHold(): void {
    if (this.activeButton === null) return;
    const started = this.downAt.get(this.activeButton);
    if (started === undefined) return;
    const heldMs = performance.now() - started;
    let implied: Severity = "mild";
    if (heldMs >= HOLD_URGENT_MS) implied = "urgent";
    else if (heldMs >= HOLD_MODERATE_MS) implied = "moderate";

    const base = this.severity();
    const chosen = SEVERITY_RANK[implied] > SEVERITY_RANK[base] ? implied : base;
    this.holdOverride.set(chosen === base ? null : chosen);
  }

  private clearPoll(): void {
    if (this.pollHandle !== null) {
      clearInterval(this.pollHandle);
      this.pollHandle = null;
    }
  }

  private refreshCarers(): void {
    this.api.listCarers().subscribe({
      next: (cs) => this.carers.set(cs),
      error: (err) => console.error("listCarers failed", err),
    });
  }
}
