import { HttpInterceptorFn } from "@angular/common/http";
import { Provider } from "@angular/core";

// Local test mode is off. This is the file every build uses unless it asks for
// the "test-mode" configuration in angular.json, which swaps in
// test-mode.stand-in.ts. Keep this file free of stand-in code.
export const testModeProviders: Provider[] = [];
export const testModeInterceptors: HttpInterceptorFn[] = [];
