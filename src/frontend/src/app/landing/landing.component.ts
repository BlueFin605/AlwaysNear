import { Component, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { FAQ } from "../faq/faq-entries";
import { FaqListComponent } from "../faq/faq-list.component";

/** A picture of the real app, in public/screens. Made by e2e/screenshots/capture.mjs. */
export interface Screenshot {
  src: string;
  width: number;
  height: number;
  alt: string;
}

interface Feature {
  emoji: string;
  title: string;
  text: string;
  shot: Screenshot;
}

/** Public page at `/` for people who are not signed in. */
@Component({
  selector: "app-landing",
  standalone: true,
  imports: [RouterLink, FaqListComponent],
  templateUrl: "./landing.component.html",
  styleUrl: "./landing.component.scss",
})
export class LandingComponent {
  private auth = inject(AuthService);

  readonly heroShot: Screenshot = {
    src: "/screens/patient.png",
    width: 860,
    height: 1720,
    alt: "The patient's screen: a dial from mild to urgent, above big buttons for Water, Tea / Coffee, Snack, Medication and Just need you here",
  };

  readonly features: readonly Feature[] = [
    {
      emoji: "💧",
      title: "Ask with one tap",
      text: "Five big buttons: Water, Tea / Coffee, Snack, Medication and Just need you here.",
      shot: {
        src: "/screens/sent.png",
        width: 860,
        height: 1120,
        alt: "The call buttons, and below them a line saying the call was sent to 2 of 2 devices",
      },
    },
    {
      emoji: "⏱️",
      title: "Say how urgent it is",
      text: "Set the dial to mild, moderate or urgent, or hold a button for longer to raise it.",
      shot: {
        src: "/screens/urgent.png",
        width: 860,
        height: 1120,
        alt: "The dial pointing at urgent while the Water button is held down",
      },
    },
    {
      emoji: "🔔",
      title: "Their phone tells them",
      text: "Carers get a notification with your name, what you need and how urgent it is, even when AlwaysNear is not open.",
      shot: {
        src: "/screens/carer.png",
        width: 860,
        height: 1120,
        alt: "The carer's screen with notifications on, listing three calls with how urgent each one was and when it came",
      },
    },
    {
      emoji: "💛",
      title: "Share the caring",
      text: "Link more than one carer. Every call goes to all of them.",
      shot: {
        src: "/screens/carers.png",
        width: 860,
        height: 1120,
        alt: "The patient's list of carers, with two made-up names and a button to invite another",
      },
    },
  ];

  readonly steps = [
    { title: "Sign in on each phone", text: "One person chooses I'm the patient. The others choose I'm a carer." },
    { title: "Link with a code", text: "The patient makes a six-character code, and the carer enters it." },
    { title: "Tap when you need something", text: "Once the carer allows notifications, their phone tells them." },
  ];

  readonly questions = FAQ.filter((entry) => entry.onLanding);

  /** Which button's sign-in failed, so the message shows beside it. */
  readonly failedAt = signal<"hero" | "closing" | null>(null);

  signIn(from: "hero" | "closing"): void {
    this.failedAt.set(null);
    this.auth.beginLogin().catch((err) => {
      console.error("Failed to start sign-in", err);
      this.failedAt.set(from);
    });
  }
}
