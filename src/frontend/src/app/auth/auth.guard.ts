import { inject } from "@angular/core";
import { CanActivateFn, CanMatchFn, ResolveFn } from "@angular/router";
import { AuthService } from "./auth.service";

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const token = await auth.getValidIdToken();
  if (token) return true;
  await auth.beginLogin();
  return false;
};

// Both wait for an expired token to be refreshed, so a public page opens only
// once it is known who is signed in. Neither starts a sign-in. A failed refresh
// counts as signed out, so a public page never stays blank.
const isSignedIn = async (): Promise<boolean> => {
  const auth = inject(AuthService);
  try {
    return !!(await auth.getValidIdToken());
  } catch (err) {
    console.error("Failed to check who is signed in", err);
    return false;
  }
};

/** Skips the route for visitors, so the next route with the same path is used. */
export const whenSignedIn: CanMatchFn = isSignedIn;

/** For pages open to anyone that look different when signed in. */
export const resolveSignedIn: ResolveFn<boolean> = isSignedIn;
