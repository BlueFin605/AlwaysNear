import { Component, input } from "@angular/core";
import type { FaqEntry } from "./faq-entries";

/** Questions that open to show their answers. */
@Component({
  selector: "app-faq-list",
  standalone: true,
  template: `
    @for (entry of entries(); track entry.id) {
      <details [id]="entry.id" [open]="entry.id === openId()">
        <summary>{{ entry.question }}</summary>
        <p>{{ entry.answer }}</p>
      </details>
    }
  `,
  styles: [
    `
      details {
        margin-bottom: 0.75rem;
        padding: 0 1rem;
        border: 1px solid rgba(255, 255, 255, 0.3);
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.06);
      }
      summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        min-height: 48px;
        padding: 0.25rem 0;
        list-style: none;
        font-weight: 600;
        cursor: pointer;
      }
      summary::-webkit-details-marker {
        display: none;
      }
      summary::after {
        content: "";
        flex: none;
        width: 8px;
        height: 8px;
        margin-right: 4px;
        border: solid currentColor;
        border-width: 0 2px 2px 0;
        transform: rotate(45deg);
      }
      details[open] > summary::after {
        transform: rotate(-135deg);
      }
      p {
        margin: 0 0 1rem;
        line-height: 1.5;
      }
    `,
  ],
})
export class FaqListComponent {
  readonly entries = input.required<readonly FaqEntry[]>();
  /** The question that starts open. */
  readonly openId = input<string | null>(null);
}
