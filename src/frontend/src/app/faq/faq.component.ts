import { Component, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LastPlace } from "../core/last-place";
import { MoreButtonComponent } from "../more/more-button.component";
import { FAQ } from "./faq-entries";
import { FaqListComponent } from "./faq-list.component";

/** Every question, for anyone, signed in or not. An address such as /faq#privacy opens that one. */
@Component({
  selector: "app-faq",
  standalone: true,
  imports: [RouterLink, MoreButtonComponent, FaqListComponent],
  template: `
    <div class="wrap">
      <header>
        @if (signedIn) {
          <a class="home" [routerLink]="back">Back to AlwaysNear</a>
          <app-more-button />
        } @else {
          <a class="home" routerLink="/">About AlwaysNear</a>
          <button type="button" class="sign-in" (click)="signIn()">Sign in</button>
        }
      </header>
      <main>
        @if (signInFailed()) {
          <p role="alert">Sign-in could not start. Please try again.</p>
        }
        <h1>Questions and answers</h1>
        <app-faq-list [entries]="entries" [openId]="fragment()" />
      </main>
    </div>
  `,
  styles: [
    `
      .wrap {
        max-width: 640px;
        margin: 0 auto;
        padding: 1.5rem;
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
      }
      .home {
        display: inline-flex;
        align-items: center;
        min-height: 48px;
      }
      .sign-in {
        min-height: 48px;
        padding: 0 1.2rem;
        border: 2px solid #fff;
        border-radius: 12px;
        background: transparent;
        color: #fff;
      }
      h1 {
        margin: 0 0 1.5rem;
      }
    `,
  ],
})
export class FaqComponent {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  /** Resolved by the route, so the header does not change after the page opens. */
  readonly signedIn = this.route.snapshot.data["signedIn"] === true;
  readonly back = inject(LastPlace).path ?? "/";
  readonly entries = FAQ;
  readonly fragment = toSignal(this.route.fragment, { initialValue: null });

  readonly signInFailed = signal(false);

  signIn(): void {
    this.signInFailed.set(false);
    this.auth.beginLogin().catch((err) => {
      console.error("Failed to start sign-in", err);
      this.signInFailed.set(true);
    });
  }
}
