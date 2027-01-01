# Brief Beacon Clarity

Build BriefReady, a responsive web app. No login, no database.
The user pastes a client's website/app request (or loads a sample) and clicks Review.
A server function uses a Gemini model to return JSON points: area, label
(Confirmed/Unclear), value, exact quote. Validate with Zod.
In code, check every quote exists in the request (ignore case and spacing);
drop any that don't. Never invent facts.
Areas: goal, audience, roles/accounts, pages, features, notifications, content,
data and error cases, design, platform, deadline, budget, responsibilities,
acceptance criteria. Relevant areas with no point are Missing.
Flag vague words (modern, simple, ASAP, quickly, user-friendly) as Unclear.
Show the original beside an editable brief and deliverables checklist.
Use only Confirmed facts; otherwise write "To be confirmed".
User edits are labelled "Added by user". Add copy buttons.
Save drafts in localStorage. Handle empty, too short, over 5000 characters,
AI failure with retry, and repeat reviews. Rate limit the server function.
Warn users not to paste personal data, as text is sent to an AI service.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://brief-beacon-clarity.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c1401dd6-395d-42ad-a2ea-a584ef95adac).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
## Round 2 Notes & Known Limitations

- **AI provider:** Uses [Lovable](https://lovable.dev)'s built-in AI setup rather than a separate self-hosted Gemini API key.
- **Rate limiting:** Basic in-memory limit (~5 reviews/min per visitor address); approximate, resets on restart, and can be bypassed.
- **Reply-code parsing:** One invalid code rejects the entire reply so nothing is half-applied. Single-answer areas (deadline, budget, goal, content, design) accept one letter only.
- **Vague "Other" notes:** Free-text notes like `"ASAP"` stay **Unclear** instead of being forced to **Confirmed**.
- **Scope blocker rule:** Scope counts as settled only when both **Goal** and **Pages** are confirmed.
- **Extra UI control:** Added a **Remove answer** button on each answered question.
- **Label variability:** Borderline labels (such as *"around £3,000"*) can vary slightly between runs, and not-relevant area paths were rarely triggered in testing.
- **Repo sync note:** Two-way [Lovable](https://lovable.dev) sync lives on `arshiabsb/brief-beacon-clarity`; this repository (`arshiabsb/BriefReady`) holds a manual snapshot pushed from `main`.

## AI Disclosure

- **Planning & research:** Claude (Round 1/2 planning and prompt drafting).
- **Build & hosting:** [Lovable](https://lovable.dev) (live app at [https://brief-beacon-clarity.lovable.app](https://brief-beacon-clarity.lovable.app/)).
- **In-app analysis:** Gemini / Lovable built-in AI for request extraction, with code-side quote checks and Zod validation.
