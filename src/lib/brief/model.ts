import { z } from "zod";

export const MAX_REQUEST_LENGTH = 5000;
export const MIN_REQUEST_LENGTH = 40;

type AreaDef = {
  id: string;
  name: string;
  hint: string;
  /** The AI may mark the area as not relevant to this kind of project. */
  optional: boolean;
  /** Confirmed points in this area become deliverables. */
  deliverable: boolean;
};

export const AREAS = [
  { id: "goal", name: "Goal", hint: "What the project should achieve", optional: false, deliverable: false },
  { id: "audience", name: "Audience", hint: "Who will use it", optional: false, deliverable: false },
  { id: "roles_accounts", name: "Roles & accounts", hint: "User types, sign-in, permissions", optional: true, deliverable: true },
  { id: "pages", name: "Pages", hint: "Screens or pages to build", optional: false, deliverable: true },
  { id: "features", name: "Features", hint: "What people can do", optional: false, deliverable: true },
  { id: "notifications", name: "Notifications", hint: "Emails, SMS, push, alerts", optional: true, deliverable: true },
  { id: "content", name: "Content", hint: "Text, images, who supplies them", optional: false, deliverable: true },
  { id: "data_errors", name: "Data & error cases", hint: "What is stored, and what happens when things go wrong", optional: true, deliverable: false },
  { id: "design", name: "Design", hint: "Look, branding, references", optional: false, deliverable: false },
  { id: "platform", name: "Platform", hint: "Web, mobile, devices, tech", optional: false, deliverable: false },
  { id: "deadline", name: "Deadline", hint: "Dates and milestones", optional: false, deliverable: false },
  { id: "budget", name: "Budget", hint: "Amount or range", optional: false, deliverable: false },
  { id: "responsibilities", name: "Responsibilities", hint: "Who does what", optional: false, deliverable: false },
  { id: "acceptance_criteria", name: "Acceptance criteria", hint: "How 'done' is judged", optional: false, deliverable: false },
] as const satisfies readonly AreaDef[];

export type AreaId = (typeof AREAS)[number]["id"];
export const AREA_IDS = AREAS.map((a) => a.id) as [AreaId, ...AreaId[]];
export const OPTIONAL_AREA_IDS: AreaId[] = AREAS.filter((a) => a.optional).map((a) => a.id);

export const areaSchema = z.enum(AREA_IDS);
export const labelSchema = z.enum(["Confirmed", "Unclear"]);
export type PointLabel = z.infer<typeof labelSchema>;

/** One point as the AI must return it. */
export const aiPointSchema = z.object({
  area: areaSchema,
  label: labelSchema,
  value: z.string().trim().min(1).max(400),
  quote: z.string().trim().min(1).max(600),
});
export type AiPoint = z.infer<typeof aiPointSchema>;

/** The envelope the AI must return. Each point is checked on its own afterwards. */
export const aiEnvelopeSchema = z.object({
  points: z.array(z.unknown()).max(200),
  notRelevant: z.array(z.unknown()).max(20).default([]),
});

/** A point comes from the request, or from the client's reply to a question. */
export const pointSchema = aiPointSchema.extend({
  id: z.string(),
  source: z.enum(["request", "reply"]).default("request"),
});
export type Point = z.infer<typeof pointSchema>;

export const reviewSchema = z.object({
  points: z.array(pointSchema),
  notRelevant: z.array(areaSchema),
  vagueWords: z.array(z.string()),
  dropped: z.number().int().min(0),
});
export type Review = z.infer<typeof reviewSchema>;

export const reviewInputSchema = z.object({
  text: z
    .string()
    .max(MAX_REQUEST_LENGTH)
    .refine((t) => t.trim().length >= MIN_REQUEST_LENGTH),
});

export type ReviewResponse =
  | ({ ok: true } & Review)
  | { ok: false; code: "ai_failed" | "busy" | "credits" | "rate_limited"; message: string };

export type InputProblem = { code: "empty" | "too_short" | "too_long"; message: string };

export function validateRequestText(text: string): InputProblem | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { code: "empty", message: "Paste the client's request first, or load the sample." };
  }
  if (text.length > MAX_REQUEST_LENGTH) {
    return {
      code: "too_long",
      message: `That's ${text.length.toLocaleString("en")} characters. Shorten it to ${MAX_REQUEST_LENGTH.toLocaleString("en")} or fewer.`,
    };
  }
  if (trimmed.length < MIN_REQUEST_LENGTH) {
    return {
      code: "too_short",
      message: `That's too short to review. Add at least ${MIN_REQUEST_LENGTH} characters of the client's request.`,
    };
  }
  return null;
}
