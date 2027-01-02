import { Component, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { environment } from "../../environments/environment";
import { ApiService, UserRecord } from "../api/api.service";
import { AuthService } from "../auth/auth.service";
import { emailFromToken } from "../auth/email-from-token";
import { LastPlace } from "../core/last-place";
import { splitVersion } from "../core/version";

@Component({
  selector: "app-more",
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="wrap">
      <a class="back" [routerLink]="back()">Back</a>
      <h1>More</h1>
      <div role="alert">
        @if (unknown()) {
          <p>Your profile could not be loaded, so something may be missing here.</p>
          <button type="button" class="retry" (click)="load()">Try again</button>
        }
      </div>
      <nav>
        @if (isPatient()) {
          <a class="item" routerLink="/carers" data-testid="nav-carers">Carers</a>
        }
        <a class="item" routerLink="/settings" data-testid="nav-settings">Settings</a>
        <a class="item" routerLink="/faq" data-testid="nav-faq">FAQ</a>
        <button type="button" class="item" data-testid="sign-out" (click)="signOut()">Sign out</button>
      </nav>
      <p class="who">{{ email ?? me()?.displayName ?? "Signed in" }}</p>
      <p class="version" data-testid="app-version">Version {{ version }}</p>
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
      .item {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        width: 100%;
        min-height: 56px;
        padding: 0 0.5rem;
        border: none;
        border-bottom: 1px solid rgba(255, 255, 255, 0.2);
        background: transparent;
        color: #fff;
        font-size: 1.1rem;
        text-align: left;
        text-decoration: none;
      }
      .retry {
        min-height: 48px;
        padding: 0 1.2rem;
        border: 2px solid #fff;
        border-radius: 12px;
        background: transparent;
        color: #fff;
      }
      .who {
        margin-bottom: 0.25rem;
        overflow-wrap: anywhere;
      }
      .version {
        margin-top: 0;
        opacity: 0.8;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class MoreComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private last = inject(LastPlace);

  readonly email = emailFromToken(this.auth.idToken());
  readonly version = splitVersion(environment.version).commit;
  readonly me = signal<UserRecord | null>(null);
  private readonly failed = signal(false);
  /** Nothing else says who this is, so what is listed may be wrong. */
  readonly unknown = computed(() => this.failed() && !this.last.path);

  readonly isPatient = computed(() => {
    const me = this.me();
    return me ? me.role === "patient" : this.last.path === "/patient";
  });

  readonly back = computed(() => {
    if (this.last.path) return this.last.path;
    const me = this.me();
    if (!me) return "/";
    return me.role ? `/${me.role}` : "/role";
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.failed.set(false);
    this.api.getMe().subscribe({
      next: (me) => this.me.set(me),
      error: (err) => {
        console.error("Failed to load profile", err);
        this.failed.set(true);
      },
    });
  }

  signOut(): void {
    this.auth.logout();
  }
}
