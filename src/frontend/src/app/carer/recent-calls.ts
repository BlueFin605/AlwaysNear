import { Injectable, inject, signal } from "@angular/core";
import { SwPush } from "@angular/service-worker";

export interface RecentCall {
  kind: string;
  severity?: "mild" | "moderate" | "urgent";
  patientName?: string;
  at: number;
}

/** Calls that arrived while the app was open. Kept outside the carer screen, so looking at another page loses none. */
@Injectable({ providedIn: "root" })
export class RecentCalls {
  readonly list = signal<RecentCall[]>([]);

  constructor() {
    const swPush = inject(SwPush);
    swPush.messages.subscribe((msg) => {
      const m = msg as { data?: RecentCall } & RecentCall;
      this.add(m.data ?? m);
    });
    swPush.notificationClicks.subscribe(({ notification }) => {
      const data = (notification as { data?: RecentCall }).data;
      if (data) this.add(data);
    });
  }

  private add(call: RecentCall): void {
    this.list.update((r) => [call, ...r].slice(0, 25));
  }
}
