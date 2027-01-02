import { Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterOutlet } from "@angular/router";
import { filter, map } from "rxjs";
import { RecentCalls } from "./carer/recent-calls";
import { AppUpdates } from "./core/updates/app-updates";
import { UpdateBar } from "./core/updates/update-bar";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet, UpdateBar],
  template: `
    @if (barAbove()) {
      <app-update-bar />
    }
    <router-outlet />
  `,
})
export class AppComponent {
  private router = inject(Router);

  /** The message goes above the page, except where the page places it itself. */
  readonly barAbove = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => !deepest(this.router.routerState.snapshot.root).data["ownUpdateBar"]),
    ),
    { initialValue: false },
  );

  constructor() {
    inject(AppUpdates).start();
    inject(RecentCalls); // Starts collecting, whichever page the app opens on.
  }
}

function deepest(route: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
  return route.firstChild ? deepest(route.firstChild) : route;
}
