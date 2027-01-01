import { AREAS, type AreaId, type Review } from "./model";
import { areaStatus } from "./verify";

export const MAX_QUESTIONS = 5;

export type QuestionOption = {
  /** What the client reads. */
  text: string;
  /** The fact written into the brief when the client picks this option. */
  fact: string;
};

export type Question = {
  /** One question per area, so the area id is the question id. */
  id: AreaId;
  text: string;
  why: string;
  /** True when the client may pick several letters. */
  multi: boolean;
  options: readonly QuestionOption[];
};

/**
 * The hand-written question bank, most important first. "Other" is not listed:
 * every question gets it as the letter after its last option.
 */
export const QUESTION_BANK: readonly Question[] = [
  {
    id: "goal",
    text: "What is the main thing this project must achieve?",
    why: "Every later decision, from which pages to build to what to cut, is judged against this.",
    multi: false,
    options: [
      { text: "Sell products or take payments online", fact: "Main goal: sell products or take payments online" },
      { text: "Get enquiries or bookings", fact: "Main goal: get enquiries or bookings" },
      { text: "Inform people about who you are and what you do", fact: "Main goal: inform people about the business" },
      { text: "Replace a manual process (phone, paper, spreadsheets)", fact: "Main goal: replace a manual process" },
    ],
  },
  {
    id: "pages",
    text: "Which pages or screens are in scope?",
    why: "The page list sets the size of the job. Anything not on it is extra work.",
    multi: true,
    options: [
      { text: "Home", fact: "Home page" },
      { text: "About", fact: "About page" },
      { text: "Services or products", fact: "Services or products page" },
      { text: "Contact", fact: "Contact page" },
      { text: "Blog or news", fact: "Blog or news page" },
    ],
  },
  {
    id: "features",
    text: "What must people be able to do?",
    why: "Features drive most of the cost. An unlisted feature is the usual source of scope creep.",
    multi: true,
    options: [
      { text: "Send an enquiry through a contact form", fact: "Visitors can send an enquiry through a contact form" },
      { text: "Book or reserve a slot", fact: "Visitors can book or reserve a slot" },
      { text: "Buy and pay online", fact: "Visitors can buy and pay online" },
      { text: "Sign in to an account", fact: "Visitors can sign in to an account" },
      { text: "Search or filter what is on the site", fact: "Visitors can search or filter the content" },
    ],
  },
  {
    id: "content",
    text: "Who supplies the text and images?",
    why: "Waiting for content is the most common reason a launch slips.",
    multi: false,
    options: [
      { text: "We supply all text and images", fact: "Client supplies all text and images" },
      { text: "We supply the text, you source the images", fact: "Client supplies the text; builder sources the images" },
      { text: "You write and source everything", fact: "Builder writes the text and sources the images" },
      { text: "Reuse what is on our current site", fact: "Content is reused from the client's current site" },
    ],
  },
  {
    id: "deadline",
    text: "When does it need to be live?",
    why: "The date decides what fits in the first version and whether the work can be taken on at all.",
    multi: false,
    options: [
      { text: "Within 2 weeks", fact: "Live within 2 weeks of starting" },
      { text: "Within 1 month", fact: "Live within 1 month of starting" },
      { text: "Within 3 months", fact: "Live within 3 months of starting" },
      { text: "No fixed date", fact: "No fixed launch date" },
    ],
  },
  {
    id: "acceptance_criteria",
    text: "How will we agree the work is done?",
    why: "Without a definition of done, revisions never end and the final invoice gets disputed.",
    multi: true,
    options: [
      { text: "You sign off each page against the agreed list", fact: "Done when the client signs off each page against the agreed list" },
      { text: "Every listed feature works on the agreed devices", fact: "Done when every listed feature works on the agreed devices" },
      { text: "A fixed number of revision rounds, then sign-off", fact: "Done after a fixed number of revision rounds and sign-off" },
      { text: "Sign-off after a test period on a preview link", fact: "Done when the client signs off after a test period on a preview link" },
    ],
  },
  {
    id: "budget",
    text: "How is the budget set?",
    why: "The budget decides how much can be built. Add the amount in brackets if you have one.",
    multi: false,
    options: [
      { text: "A fixed price for the whole project", fact: "Fixed price for the whole project" },
      { text: "An hourly or daily rate with a cap", fact: "Hourly or daily rate with a cap" },
      { text: "An hourly or daily rate, no cap", fact: "Hourly or daily rate with no cap" },
      { text: "Not decided, we need a quote first", fact: "Budget not decided: the client needs a quote first" },
    ],
  },
  {
    id: "audience",
    text: "Who is it mainly for?",
    why: "The audience shapes the wording, the layout and which devices matter most.",
    multi: true,
    options: [
      { text: "The general public", fact: "For the general public" },
      { text: "Our existing customers", fact: "For the client's existing customers" },
      { text: "Other businesses", fact: "For other businesses" },
      { text: "Our own staff", fact: "For the client's own staff" },
    ],
  },
  {
    id: "roles_accounts",
    text: "Who needs to sign in?",
    why: "Accounts and permissions add build time and need decisions about who may see what.",
    multi: true,
    options: [
      { text: "Nobody, there are no accounts", fact: "No accounts: nobody signs in" },
      { text: "Customers", fact: "Customers sign in" },
      { text: "Staff", fact: "Staff sign in" },
      { text: "Admins who manage everything", fact: "Admins sign in and manage everything" },
    ],
  },
  {
    id: "platform",
    text: "Where does it need to work?",
    why: "A website, a phone app and an internal tool are different jobs with different costs.",
    multi: true,
    options: [
      { text: "A website that works on phones and computers", fact: "A website that works on phones and computers" },
      { text: "An iPhone app", fact: "An iPhone app" },
      { text: "An Android app", fact: "An Android app" },
      { text: "Computers only", fact: "Works on computers only" },
    ],
  },
  {
    id: "responsibilities",
    text: "Who looks after the domain, hosting and upkeep?",
    why: "If nobody owns these, the site goes down or out of date and it is unclear who pays.",
    multi: true,
    options: [
      { text: "We own and pay for the domain and hosting", fact: "Client owns and pays for the domain and hosting" },
      { text: "You set up the domain and hosting", fact: "Builder sets up the domain and hosting" },
      { text: "You maintain it after launch", fact: "Builder maintains it after launch" },
      { text: "We maintain it after handover", fact: "Client maintains it after handover" },
    ],
  },
  {
    id: "design",
    text: "What should the design be based on?",
    why: "Words like “modern” mean different things to different people. A concrete starting point avoids redesigns.",
    multi: false,
    options: [
      { text: "Our existing brand (logo, colours, fonts)", fact: "Design follows the client's existing brand" },
      { text: "Example sites we will send you", fact: "Design follows example sites the client will send" },
      { text: "You propose a direction from scratch", fact: "Builder proposes a design direction from scratch" },
      { text: "A ready-made template", fact: "Design uses a ready-made template" },
    ],
  },
  {
    id: "notifications",
    text: "Which messages should be sent automatically?",
    why: "Each automatic message needs wording, a trigger and a sender, and some cost money to send.",
    multi: true,
    options: [
      { text: "An email confirmation to the customer", fact: "Email confirmation to the customer" },
      { text: "An email alert to us", fact: "Email alert to the business" },
      { text: "Text messages (SMS)", fact: "Text messages (SMS)" },
      { text: "None", fact: "No automatic messages" },
    ],
  },
  {
    id: "data_errors",
    text: "What should be stored, and what happens when something fails?",
    why: "Lost orders and silent failures are what clients notice first after launch.",
    multi: true,
    options: [
      { text: "Store every submission so we can look it up later", fact: "Every submission is stored so the business can look it up later" },
      { text: "Show a clear message and let the person try again", fact: "When something fails, show a clear message and let the person try again" },
      { text: "Email us when something fails", fact: "Email the business when something fails" },
      { text: "Store nothing, just email it to us", fact: "Nothing is stored: submissions are only emailed" },
    ],
  },
];

export function letterAt(index: number): string {
  return String.fromCharCode(65 + index);
}

/** "Other" is always the letter after the last hand-written option. */
export function otherLetter(question: Question): string {
  return letterAt(question.options.length);
}

/**
 * Up to five questions, most important first, for areas the request left
 * Missing or Unclear. Picked from the request alone, so the numbering stays
 * the same while replies are applied.
 */
export function selectQuestions(review: Pick<Review, "points" | "notRelevant">): Question[] {
  const requestOnly = { ...review, points: review.points.filter((p) => p.source === "request") };
  return QUESTION_BANK.filter((q) => {
    const status = areaStatus(q.id, requestOnly);
    return status === "Missing" || status === "Unclear";
  }).slice(0, MAX_QUESTIONS);
}

export function areaOf(question: Question): string {
  return AREAS.find((a) => a.id === question.id)?.name ?? question.id;
}

export function questionsToText(questions: Question[]): string {
  if (questions.length === 0) return "No open questions.";
  const out: string[] = ["A few questions before we start:", ""];
  questions.forEach((q, i) => {
    out.push(`${i + 1}. ${q.text}${q.multi ? " (pick all that apply)" : ""}`);
    out.push(`   Why it matters: ${q.why}`);
    q.options.forEach((o, j) => out.push(`   ${letterAt(j)}. ${o.text}`));
    out.push(`   ${otherLetter(q)}. Other (tell me what in brackets)`);
    out.push("");
  });
  out.push(
    'Reply with the question number and your letter(s), for example "1B 2AC". Add a note in brackets if you need to, for example "3D(only admins)".',
  );
  return out.join("\n");
}
