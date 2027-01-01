import { Component, ElementRef, inject, signal, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";
import { environment } from "../../environments/environment";
import { ApiService } from "../api/api.service";
import { AuthService } from "../auth/auth.service";

@Component({
  selector: "app-account-menu",
  standalone: true,
  imports: [RouterLink],
  host: {
    "(document:click)": "onDocumentClick($event)",
    "(document:keydown.escape)": "onEscape()",
  },
  template: `
    <button
      #trigger
      type="button"
      class="trigger"
      aria-label="Account"
      aria-controls="account-panel"
      [attr.aria-expanded]="open()"
      (click)="toggle()"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0z" />
      </svg>
    </button>

    @if (open()) {
      <div class="panel" id="account-panel">
        <p class="who">{{ name() ?? "Signed in" }}</p>
        <a class="item" routerLink="/faq" (click)="open.set(false)">FAQ</a>
        <button type="button" class="item sign-out" (click)="signOut()">Sign out</button>
        <p class="version">v{{ version }}</p>
      </div>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: inline-block;
        flex: none;
        text-align: left;
      }
      .trigger {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 48px;
        height: 48px;
        padding: 0;
        border: 2px solid #fff;
        border-radius: 50%;
        background: transparent;
        color: #fff;
      }
      .trigger svg {
        width: 24px;
        height: 24px;
        fill: currentColor;
      }
      .panel {
        position: absolute;
        top: calc(100% + 0.5rem);
        right: 0;
        z-index: 20;
        width: max-content;
        min-width: 12rem;
        max-width: min(18rem, calc(100vw - 3rem));
        padding: 0.5rem;
        border: 2px solid #fff;
        border-radius: 12px;
        background: #0b3d91;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      }
      .who {
        margin: 0;
        padding: 0.5rem;
        overflow-wrap: anywhere;
      }
      .item {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        width: 100%;
        min-height: 48px;
        padding: 0 0.5rem;
        border: none;
        border-top: 1px solid rgba(255, 255, 255, 0.2);
        background: transparent;
        color: #fff;
        text-align: left;
        text-decoration: none;
      }
      .sign-out {
        border-bottom: 1px solid rgba(255, 255, 255, 0.2);
      }
      .item:hover {
        background: rgba(255, 255, 255, 0.1);
      }
      .version {
        margin: 0;
        padding: 0.5rem 0.5rem 0.25rem;
        font-size: 0.75rem;
        opacity: 0.7;
        font-family: ui-monospace, SFMono-Regular, monospace;
      }
    `,
  ],
})
export class AccountMenuComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private trigger = viewChild.required<ElementRef<HTMLButtonElement>>("trigger");

  version = environment.version;
  open = signal(false);
  name = signal<string | undefined>(undefined);

  constructor() {
    this.api.getMe().subscribe({
      next: (me) => this.name.set(me.displayName),
      error: (err) => console.error("Failed to load profile", err),
    });
  }

  toggle(): void {
    this.open.update((o) => !o);
  }

  onDocumentClick(ev: Event): void {
    if (!this.host.nativeElement.contains(ev.target as Node)) this.open.set(false);
  }

  onEscape(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.trigger().nativeElement.focus();
  }

  signOut(): void {
    this.open.set(false);
    this.auth.logout();
  }
}
