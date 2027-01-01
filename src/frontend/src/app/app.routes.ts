import { Routes } from "@angular/router";
import { authGuard, resolveSignedIn, whenSignedIn } from "./auth/auth.guard";

export const routes: Routes = [
  {
    path: "",
    pathMatch: "full",
    canMatch: [whenSignedIn],
    loadComponent: () => import("./home/home.component").then((m) => m.HomeComponent),
  },
  {
    path: "",
    pathMatch: "full",
    loadComponent: () => import("./landing/landing.component").then((m) => m.LandingComponent),
  },
  {
    path: "faq",
    resolve: { signedIn: resolveSignedIn },
    loadComponent: () => import("./faq/faq.component").then((m) => m.FaqComponent),
  },
  {
    path: "auth/callback",
    loadComponent: () => import("./auth/callback.component").then((m) => m.CallbackComponent),
  },
  {
    path: "role",
    loadComponent: () => import("./role-select/role-select.component").then((m) => m.RoleSelectComponent),
    canActivate: [authGuard],
  },
  {
    path: "patient",
    loadComponent: () => import("./patient/patient.component").then((m) => m.PatientComponent),
    canActivate: [authGuard],
  },
  {
    path: "carer",
    loadComponent: () => import("./carer/carer.component").then((m) => m.CarerComponent),
    canActivate: [authGuard],
  },
  { path: "**", redirectTo: "" },
];
