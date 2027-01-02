import { Component, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { SwPush } from "@angular/service-worker";
import { environment } from "../../environments/environment";
import { ApiService, UserRecord } from "../api/api.service";
import { AuthService } from "../auth/auth.service";
import { emailFromToken } from "../auth/email-from-token";
import { LastPlace } from "../core/last-place";
import { AppUpdates } from "../core/updates/app-updates";
import { splitVersion } from "../core/version";
import { NotificationSetup } from "../push/notification-setup";

@Component({
  selector: "app-settings",
  standalone: true,
  imports: [RouterLink],
  templateUrl: "./settings.component.html",
  styleUrl: "./settings.component.scss",
})
export class SettingsComponent {
  private api = inject(ApiService);
  private last = inject(LastPlace);
  readonly notifications = inject(NotificationSetup);
  readonly updates = inject(AppUpdates);

  readonly email = emailFromToken(inject(AuthService).idToken());
  readonly version = splitVersion(environment.version);
  readonly me = signal<UserRecord | null>(null);
  /** Only carers are sent notifications. */
  readonly isCarer = computed(() => {
    const me = this.me();
    return me ? me.role === "carer" : this.last.path === "/carer";
  });

  private readonly failed = signal(false);
  /** Nothing else says who this is, so a carer's section may be missing. */
  readonly unknown = computed(() => this.failed() && !this.last.path);

  readonly checking = signal(false);
  readonly checkResult = signal<string | null>(null);

  readonly diag = {
    standalone:
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
        ? "yes"
        : "no",
    iosLike: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document) ? "yes" : "no",
    hasSwApi: "serviceWorker" in navigator ? "yes" : "no",
    hasPushApi: "PushManager" in window ? "yes" : "no",
    swPushEnabled: inject(SwPush).isEnabled ? "yes" : "no",
    notifPermission: typeof Notification !== "undefined" ? Notification.permission : "unsupported",
    userAgent: navigator.userAgent,
  };

  constructor() {
    this.load();
  }

  load(): void {
    this.failed.set(false);
    this.api.getMe().subscribe({
      next: (me) => {
        this.me.set(me);
        if (me.role === "carer") void this.notifications.refresh(false);
      },
      error: (err) => {
        console.error("Failed to load profile", err);
        this.failed.set(true);
      },
    });
  }

  async check(): Promise<void> {
    if (!this.updates.canCheck) {
      this.checkResult.set("This browser cannot look for new versions. Reload the page to get the latest.");
      return;
    }
    this.checking.set(true);
    this.checkResult.set(null);
    try {
      // When there is one, the Update button below says so.
      if (!(await this.updates.check())) this.checkResult.set("You have the latest version.");
    } catch (err) {
      console.warn("Could not look for a new version", err);
      this.checkResult.set("Could not check. Are you online?");
    } finally {
      this.checking.set(false);
    }
  }
}
