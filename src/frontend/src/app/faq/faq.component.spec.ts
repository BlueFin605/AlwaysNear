import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { AuthService } from "../auth/auth.service";
import { LastPlace } from "../core/last-place";
import { FaqComponent } from "./faq.component";

describe("the FAQ's way back when signed in", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: "faq", component: FaqComponent, data: { signedIn: true } }]),
        { provide: AuthService, useValue: {} },
      ],
    });
  });

  async function back(last: LastPlace["path"]): Promise<string | null | undefined> {
    TestBed.inject(LastPlace).path = last;
    const harness = await RouterTestingHarness.create("/faq");
    return harness.routeNativeElement?.querySelector("a.home")?.getAttribute("href");
  }

  it.each(["/patient", "/carer", "/role"] as const)("leads to the screen last shown, %s", async (last) => {
    expect(await back(last)).toBe(last);
  });

  it("leads to / when there is none", async () => {
    expect(await back(null)).toBe("/");
  });
});
