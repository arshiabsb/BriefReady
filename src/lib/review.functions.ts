import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { reviewInputSchema, type ReviewResponse } from "./brief/model";
import { takeSlot, type HitStore } from "./brief/rate-limit";
import { runReview } from "./review.server";

// In memory only: approximate, resets on restart, not shared between instances.
const hits: HitStore = new Map();

export const reviewRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => reviewInputSchema.parse(d))
  .handler(async ({ data }): Promise<ReviewResponse> => {
    const visitor =
      getRequestHeader("cf-connecting-ip") ??
      getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    const slot = takeSlot(hits, visitor, Date.now());
    if (!slot.allowed) {
      return {
        ok: false,
        code: "rate_limited",
        message: `You've reached the limit of 5 reviews a minute. Try again in ${slot.retryAfterSeconds} seconds.`,
      };
    }
    return runReview(data.text);
  });
