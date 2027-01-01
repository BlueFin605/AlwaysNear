import { Component, OnDestroy, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SwUpdate, VersionReadyEvent } from "@angular/service-worker";
import { Subscription, filter, interval } from "rxjs";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class AppComponent implements OnDestroy {
  private swUpdate = inject(SwUpdate);
  private subs: Subscription[] = [];
  private visibilityHandler = (): void => {
    if (document.visibilityState === "visible") this.checkForUpdate();
  };

  constructor() {
    if (!this.swUpdate.isEnabled) return;

    this.subs.push(
      this.swUpdate.versionUpdates
        .pipe(filter((e): e is VersionReadyEvent => e.type === "VERSION_READY"))
        .subscribe(async () => {
          try {
            await this.swUpdate.activateUpdate();
          } finally {
            location.reload();
          }
        }),
    );

    this.subs.push(interval(5 * 60 * 1000).subscribe(() => this.checkForUpdate()));
    document.addEventListener("visibilitychange", this.visibilityHandler);
    this.checkForUpdate();
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    document.removeEventListener("visibilitychange", this.visibilityHandler);
  }

  private async checkForUpdate(): Promise<void> {
    try {
      await this.swUpdate.checkForUpdate();
    } catch {
      /* offline or transient */
    }
  }
}
