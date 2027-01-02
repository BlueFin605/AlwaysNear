export interface FaqEntry {
  /** Opens the question from an address: /faq#safety. Links may be shared, so do not change one. */
  id: string;
  question: string;
  answer: string;
  onLanding?: boolean;
}

/** Every question, in order. The FAQ page shows them all, the landing page those marked for it. */
export const FAQ: readonly FaqEntry[] = [
  {
    id: "what",
    question: "What is AlwaysNear?",
    answer:
      "A call button for two or more phones. One person taps what they need, such as Water or Just need you here, and the people who care for them get a notification.",
  },
  {
    id: "emergencies",
    question: "Can I use it in an emergency?",
    answer:
      "No. A notification can be late, silenced or missed, and it needs both phones to be online. In an emergency, call your local emergency number.",
    onLanding: true,
  },
  {
    id: "iphone",
    question: "Does it work on an iPhone?",
    answer:
      "Yes, but a carer's iPhone only gets notifications when AlwaysNear is on its Home Screen. Open it in Safari, tap Share, then Add to Home Screen. Open AlwaysNear from the Home Screen, sign in there and allow notifications.",
    onLanding: true,
  },
  {
    id: "link",
    question: "How do I link a carer?",
    answer:
      "The patient taps More, then Carers, then Generate invite to get a six-character code. The carer signs in, chooses I'm a carer and enters it. Each code works once and lasts 24 hours.",
    onLanding: true,
  },
  {
    id: "more-carers",
    question: "Can I have more than one carer?",
    answer:
      "Yes. Make a new code for each one. Every call goes to all of them, on every device where they have turned notifications on. A carer can be linked to one patient.",
  },
  {
    id: "urgency",
    question: "How do I say it is urgent?",
    answer:
      "Tap mild, moderate or urgent on the dial before you tap a button, or hold the button down for longer. The dial moves as you hold, and the call goes when you let go. The notification says how urgent it is.",
  },
  {
    id: "delivered",
    question: "How do I know my call got through?",
    answer:
      "After a call, the screen shows how many of your carers' devices it was sent to. It cannot show whether anyone has seen it, and carers cannot reply in the app. If it says your call may not have reached anyone, it could not be sent, no answer came back in time, or no carer has notifications working, so phone your carer.",
    onLanding: true,
  },
  {
    id: "sound",
    question: "Will the carer's phone make a sound?",
    answer:
      "That is up to the phone. AlwaysNear sends an ordinary notification, so the phone's own sound, silent and Do Not Disturb settings apply. Send a test call to check.",
  },
  {
    id: "history",
    question: "Is there a history of calls?",
    answer:
      "No. Calls are not saved. A carer's screen lists the ones that arrive while the app is open, and the list is gone when it is closed.",
  },
  {
    id: "privacy",
    question: "Who can see what?",
    answer:
      "Calls go only to your linked carers. They see your name, what you asked for and how urgent it is. You see the names of your carers. If an account has no name, its email address is shown instead.",
    onLanding: true,
  },
  {
    id: "unlink",
    question: "Can I remove a carer or change my role?",
    answer:
      "You can change your role until you link with someone. After that the app has no way to change it or to remove a carer, so give a code only to someone you trust.",
  },
  {
    id: "cost",
    question: "Is it free?",
    answer: "Yes. It is a personal project and has no charge.",
  },
];
