import { Component, inject } from "@angular/core";
import { PatientCalls } from "../../patient/patient-calls";
import { AppUpdates } from "./app-updates";

/**
 * Says a new version is out and offers it. In the flow of the page, so it covers nothing. Held back while a call is
 * on its way, since updating would lose the answer.
 */
@Component({
  selector: "app-update-bar",
  standalone: true,
  template: `
    <div role="status">
      @if (updates.offered() && !calls.sending()) {
        <div class="bar" data-testid="update-bar">
          <span>A new version is ready. Unsaved work is lost.</span>
          <span class="buttons">
            <button type="button" class="update" data-testid="update-now" (click)="updates.update()">Update</button>
            <button type="button" data-testid="update-later" (click)="updates.later()">Later</button>
          </span>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 0.25rem 1rem;
        margin-top: 0.375rem;
        padding: 0.25rem 0.5rem;
        border: 1px solid #9cc1ff;
        border-radius: 8px;
        background: #06275e;
        font-size: 0.85rem;
        text-align: center;
      }
      .buttons {
        display: flex;
        gap: 0.5rem;
      }
      button {
        min-height: 48px;
        min-width: 6rem;
        padding: 0 1rem;
        border: 2px solid #fff;
        border-radius: 10px;
        background: transparent;
        color: #fff;
      }
      .update {
        background: #fff;
        color: #0b3d91;
        font-weight: 600;
      }
    `,
  ],
})
export class UpdateBar {
  protected readonly updates = inject(AppUpdates);
  protected readonly calls = inject(PatientCalls);
}
