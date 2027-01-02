import { provideHttpClient } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { SwPush, SwUpdate } from "@angular/service-worker";
import { NEVER, Subject } from "rxjs";
import { AppComponent } from "./app.component";
import { RecentCalls } from "./carer/recent-calls";

describe("app frame", () => {
  it("collects calls from the start, before the carer screen has been opened", () => {
    const messages = new Subject<object>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: SwPush, useValue: { messages, notificationClicks: NEVER } },
        { provide: SwUpdate, useValue: { isEnabled: false } },
      ],
    });
    TestBed.createComponent(AppComponent);
    messages.next({ data: { kind: "water", at: 1 } });
    expect(TestBed.inject(RecentCalls).list()).toEqual([{ kind: "water", at: 1 }]);
  });
});
