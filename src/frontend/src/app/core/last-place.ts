import { Injectable } from "@angular/core";

/**
 * The main screen this person was last on, so a way back leads straight there. Going through "/" would first wait
 * for the profile, which delays the call buttons.
 */
@Injectable({ providedIn: "root" })
export class LastPlace {
  path: "/patient" | "/carer" | "/role" | null = null;
}
