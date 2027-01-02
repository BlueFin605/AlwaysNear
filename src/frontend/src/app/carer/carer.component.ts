import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { ApiService, UserRecord } from "../api/api.service";
import { LastPlace } from "../core/last-place";
import { MoreButtonComponent } from "../more/more-button.component";
import { NotificationSetup } from "../push/notification-setup";
import { RecentCalls } from "./recent-calls";

@Component({
  selector: "app-carer",
  standalone: true,
  imports: [FormsModule, RouterLink, MoreButtonComponent],
  template: `
    <div class="wrap">
      <header>
        <h1>AlwaysNear</h1>
        <app-more-button />
      </header>

      <div role="alert">
        @if (profileFailed()) {
          <p>Your profile could not be loaded, so this screen can't tell whether this phone will get calls.</p>
          <button type="button" class="retry" (click)="refreshMe()">Try again</button>
        }
      </div>

      @if (!me()) {
        @if (!profileFailed()) {
          <p role="status">Loading&hellip;</p>
        }
      } @else if (me()?.linkedPatientId) {
        <p class="status">
          Linked.
          @if (notifications.state() === "on") {
            Notifications are on for this device.
          }
        </p>
        <div role="alert">
          @if (warning(); as reason) {
            <div class="warning">
              <p><strong>This phone will not get calls.</strong> {{ reason }}</p>
              <a routerLink="/settings">Open Settings</a>
            </div>
          }
        </div>

        <section>
          <h2>Recent</h2>
          @if (recent.list().length === 0) {
            <p class="muted">No calls yet.</p>
          } @else {
            <ul class="recent">
              @for (c of recent.list(); track c.at) {
                <li>
                  <span class="emoji">{{ emojiFor(c.kind) }}</span>
                  <span class="kind">{{ c.kind }}</span>
                  @if (c.severity) {
                    <span class="severity sev-{{ c.severity }}">{{ c.severity }}</span>
                  }
                  <span class="time">{{ timeAgo(c.at) }}</span>
                </li>
              }
            </ul>
          }
        </section>
      } @else {
        <p>Enter the invite code your patient gave you:</p>
        <div class="invite-row">
          <input [(ngModel)]="code" placeholder="ABC234" maxlength="6" />
          <button (click)="accept()" [disabled]="busy() || code().length !== 6">Link</button>
        </div>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      }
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
        margin-bottom: 1.5rem;
      }
      h1 {
        margin: 0;
      }
      .status {
        opacity: 0.85;
      }
      .retry {
        min-height: 48px;
        padding: 0 1.2rem;
        border: 2px solid #fff;
        border-radius: 12px;
        background: transparent;
        color: #fff;
      }
      .warning {
        margin-bottom: 1.5rem;
        padding: 0.25rem 1rem 0.5rem;
        border: 2px solid #fff;
        border-radius: 12px;
        background: #b3261e;
        line-height: 1.4;
      }
      .warning a {
        display: inline-flex;
        align-items: center;
        min-height: 48px;
        color: #fff;
        font-weight: 600;
      }
      .invite-row {
        display: flex;
        gap: 0.5rem;
      }
      input {
        flex: 1;
        padding: 0.8rem;
        font-size: 1.4rem;
        text-align: center;
        letter-spacing: 0.3rem;
        text-transform: uppercase;
        border: 2px solid #fff;
        background: transparent;
        color: #fff;
        border-radius: 10px;
      }
      .invite-row button {
        padding: 0 1.2rem;
        border: 2px solid #fff;
        background: transparent;
        color: #fff;
        border-radius: 10px;
      }
      .error {
        color: #ffb3b3;
      }
      .recent {
        list-style: none;
        padding: 0;
      }
      .recent li {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        padding: 0.6rem 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      .emoji {
        font-size: 1.4rem;
      }
      .kind {
        flex: 1;
      }
      .severity {
        font-size: 0.8rem;
        padding: 0.1rem 0.4rem;
        border-radius: 6px;
      }
      .sev-mild {
        background: #2a6;
      }
      .sev-moderate {
        background: #c84;
      }
      .sev-urgent {
        background: #c33;
      }
      .time {
        opacity: 0.7;
        font-size: 0.85rem;
      }
      .muted {
        opacity: 0.7;
      }
    `,
  ],
})
export class CarerComponent {
  private api = inject(ApiService);
  readonly notifications = inject(NotificationSetup);
  readonly recent = inject(RecentCalls);

  me = signal<UserRecord | null>(null);
  code = signal("");
  busy = signal(false);
  error = signal<string | null>(null);
  profileFailed = signal(false);

  /** Why this phone will not get calls. null when it will, or while that is not known. */
  warning = computed<string | null>(() => {
    switch (this.notifications.state()) {
      case "off": {
        if (this.notifications.lastStatus() !== "error") return "Notifications are off.";
        const why = this.notifications.lastError();
        return why ? `Notifications could not be set up: ${why}` : "Notifications could not be set up.";
      }
      case "blocked":
        return "Notifications are blocked.";
      case "needs-install":
        return "On iPhone, AlwaysNear must be added to the Home Screen first.";
      case "unsupported":
        return "This browser can't show notifications.";
      case "not-configured":
        return "Notifications aren't set up on the server yet.";
      default:
        return null;
    }
  });

  constructor() {
    inject(LastPlace).path = "/carer";
    this.refreshMe();
  }

  accept(): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.acceptInvite(this.code().toUpperCase()).subscribe({
      next: ({ linkedPatientId }) => {
        // Known from the reply, so a profile that fails to reload does not ask for a code again.
        this.me.update((me) => me && { ...me, linkedPatientId });
        this.busy.set(false);
        void this.notifications.enable();
        this.refreshMe();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.error ?? "Failed to accept invite");
      },
    });
  }

  emojiFor(kind: string): string {
    return (
      { water: "💧", "tea-coffee": "☕", snack: "🍪", medication: "💊", "just-need-you": "💛" }[kind] ?? "🔔"
    );
  }

  timeAgo(at: number): string {
    const diff = Date.now() - at;
    if (diff < 60_000) return "just now";
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    return new Date(at).toLocaleTimeString();
  }

  refreshMe(): void {
    this.profileFailed.set(false);
    this.api.getMe().subscribe({
      next: (me) => {
        this.me.set(me);
        if (me.linkedPatientId) void this.notifications.refresh(true);
      },
      error: (err) => {
        console.error("Failed to load profile", err);
        // A profile already on screen is still good.
        this.profileFailed.set(!this.me());
      },
    });
  }
}
