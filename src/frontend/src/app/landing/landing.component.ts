import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { FAQ } from "../faq/faq-entries";
import { FaqListComponent } from "../faq/faq-list.component";

/** A picture of the real app, kept in public/screens. */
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
  /** Leave out until the picture exists; the page then shows only the text. */
  shot?: Screenshot;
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

  /** The picture at the top. The call button symbols stand in until it exists. */
  readonly heroShot: Screenshot | undefined = undefined;

  readonly features: readonly Feature[] = [
    {
      emoji: "💧",
      title: "Ask with one tap",
      text: "Five big buttons: Water, Tea / Coffee, Snack, Medication and Just need you here.",
    },
    {
      emoji: "⏱️",
      title: "Say how urgent it is",
      text: "Set the dial to mild, moderate or urgent, or hold a button for longer to raise it.",
    },
    {
      emoji: "🔔",
      title: "Their phone tells them",
      text: "Carers get a notification with your name, what you need and how urgent it is, even when AlwaysNear is not open.",
    },
    {
      emoji: "💛",
      title: "Share the caring",
      text: "Link more than one carer. Every call goes to all of them.",
    },
  ];

  readonly steps = [
    { title: "Sign in on each phone", text: "One person chooses I'm the patient. The others choose I'm a carer." },
    { title: "Link with a code", text: "The patient makes a six-character code, and the carer enters it." },
    { title: "Tap when you need something", text: "Once the carer allows notifications, their phone tells them." },
  ];

  readonly questions = FAQ.filter((entry) => entry.onLanding);

  signIn(): void {
    void this.auth.beginLogin();
  }
}
