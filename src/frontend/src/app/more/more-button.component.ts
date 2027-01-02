import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

/** Leads to everything that is not the screen itself. At the top right of each screen. */
@Component({
  selector: "app-more-button",
  standalone: true,
  imports: [RouterLink],
  template: `<a class="more" routerLink="/more" data-testid="nav-more">More</a>`,
  styles: [
    `
      :host {
        flex: none;
      }
      .more {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-width: 48px;
        height: 48px;
        padding: 0 1rem;
        border: 2px solid #fff;
        border-radius: 12px;
        color: #fff;
        font-weight: 600;
        text-decoration: none;
      }
    `,
  ],
})
export class MoreButtonComponent {}
