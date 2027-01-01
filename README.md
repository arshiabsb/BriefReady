# BriefReady

Turn a vague client request into an editable brief that shows what is **Confirmed**, **Unclear** and **Missing**.

**Live demo:** https://brief-beacon-clarity.lovable.app/

Team **Umbra** | Arshia Bhandari, B.Tech, SRMIST | MeetAndHack, Round 2

## The problem

Freelancers and small teams often receive requests such as "Build a modern website quickly." Pages, features, content, deadline and the definition of done are missing. Guessing them leads to rework and delays.

## Features

- Paste a request, or load a sample, and see it beside the review
- Confirmed, Unclear and Missing labels, backed by exact quotes
- Vague words such as "simple" and "ASAP" flagged
- Editable brief and deliverables checklist with copy buttons
- Up to five prioritised questions with lettered options
- Reply codes such as `1B 2AC 3D(only admins)` update the brief
- Click a point to highlight its evidence
- "Ready to start?" panel listing blockers
- Drafts saved in the browser

## How to use

1. Paste the client's request and click **Review**.
2. Check each point against its quote and edit where needed.
3. Copy the questions and send them to the client.
4. Paste the reply codes to update the brief.
5. Copy the brief and checklist.

## How it works

Request → server function → Gemini model → schema validation → quote check → gap check → brief and questions → human review

A point is kept only if its quote appears in the original request. Questions come from a hand-written question bank, and reply codes are read by ordinary code, not AI.

## Tech stack

Lovable, TanStack Start, React, TypeScript, Tailwind CSS, Gemini, Zod, Vitest

## Run locally

```bash
git clone https://github.com/arshiabsb/BriefReady.git
cd BriefReady
npm install
npm run dev
```

> **Note:** The AI review uses [Lovable](https://lovable.dev)'s built-in AI service rather than a separate Gemini API key, so no `.env` file is needed for the live demo. Running the AI review locally outside Lovable may require adapting the server function.

## Tests

```bash
npx vitest run
```

## Privacy and security

- Request text is sent to an AI service. Do not paste personal or confidential data.
- There are no accounts or database. Drafts stay in your browser.
- API keys stay on the server.

## Known limitations

- English website and app requests only
- A real quote can still be misread, so review the brief before using it
- Free-text client replies must be added by hand
- Rate limiting is basic (about 5 reviews a minute per visitor), resets on restart and can be bypassed

## Roadmap

1. **Hindi, Punjabi and Hinglish requests**, so users can paste messages as clients write them
2. **Client sign-off with version history**, so both sides can see what was agreed
3. **Templates for design and marketing work**, to cover more freelancers


## AI disclosure

- **Planning & documentation:** Claude helped plan the project, structure the prompts, and draft documentation.
- **Code generation & hosting:** [Lovable](https://lovable.dev) generated the app code and hosts the live demo (`https://brief-beacon-clarity.lovable.app/`).
- **In-app analysis:** Uses Lovable's built-in AI (Gemini) to extract structured points from client requests, paired with Zod validation and code-side quote verification so unverified facts are dropped.
