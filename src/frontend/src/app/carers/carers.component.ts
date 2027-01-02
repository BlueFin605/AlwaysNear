import { Component, inject, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { ApiService, CarerSummary } from "../api/api.service";

/** A patient's carers, and the way to invite one. */
@Component({
  selector: "app-carers",
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="wrap">
      <a class="back" routerLink="/patient">Back to call buttons</a>
      <h1>Carers</h1>

      @if (failed()) {
        <p role="alert">Your carers could not be loaded.</p>
        <button type="button" class="action" (click)="load()">Try again</button>
      } @else if (carers(); as list) {
        @if (list.length === 0) {
          <p>No carers linked yet, so your calls reach nobody.</p>
        } @else {
          <ul>
            @for (c of list; track c.userId) {
              <li>{{ c.displayName ?? c.userId }}</li>
            }
          </ul>
        }
      } @else {
        <p role="status">Loading&hellip;</p>
      }

      <button type="button" class="action invite-button" (click)="newInvite()" [disabled]="inviteBusy()">
        {{ carers()?.length ? "Invite another" : "Generate invite" }}
      </button>
      @if (inviteFailed()) {
        <p role="alert">The code could not be made. Please try again.</p>
      }
      <div role="status">
        @if (invite(); as inv) {
          <div class="invite">
            <p>Share this code (valid 24h):</p>
            <code>{{ inv.code }}</code>
          </div>
        }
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
      .back {
        display: inline-flex;
        align-items: center;
        min-height: 48px;
      }
      ul {
        padding: 0;
        list-style: none;
      }
      li {
        padding: 0.75rem 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.2);
        overflow-wrap: anywhere;
      }
      .action {
        min-height: 48px;
        padding: 0 1.2rem;
        border: 2px solid #fff;
        border-radius: 12px;
        background: transparent;
        color: #fff;
      }
      .invite code {
        display: block;
        font-size: 2rem;
        letter-spacing: 0.3rem;
        font-family: ui-monospace, SFMono-Regular, monospace;
        text-align: center;
      }
    `,
  ],
})
export class CarersComponent {
  private api = inject(ApiService);
  private router = inject(Router);

  carers = signal<CarerSummary[] | null>(null);
  failed = signal(false);
  invite = signal<{ code: string; expiresAt: number } | null>(null);
  inviteBusy = signal(false);
  inviteFailed = signal(false);

  constructor() {
    this.api.getMe().subscribe({
      // Patients only. Anyone else goes to their own screen.
      next: (me) => {
        if (me.role !== "patient") void this.router.navigate(["/"]);
      },
      error: (err) => console.error("Failed to load profile", err),
    });
    this.load();
  }

  load(): void {
    this.failed.set(false);
    this.api.listCarers().subscribe({
      next: (list) => this.carers.set(list),
      error: (err) => {
        console.error("listCarers failed", err);
        this.failed.set(true);
      },
    });
  }

  newInvite(): void {
    this.inviteBusy.set(true);
    this.inviteFailed.set(false);
    this.api.createInvite().subscribe({
      next: (r) => {
        this.invite.set(r);
        this.inviteBusy.set(false);
      },
      error: (err) => {
        console.error("invite failed", err);
        this.inviteFailed.set(true);
        this.inviteBusy.set(false);
      },
    });
  }
}
