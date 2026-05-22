# Vora

Vora is a mobile-first voice map for daily notes and tasks. It runs as one Next.js app on Vercel: the UI uses the App Router, API route handlers call Groq for transcription and extraction, and Postgres stores notes and tasks.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to a Postgres connection string.
3. Set `GROQ_MIND_API_KEY` and `GROQ_TRANSCRIPTION_API_KEY`.
4. Run `npm install`.
5. Run `npm run dev`.

The API creates its small schema on the first request. Nothing in the browser receives a Groq key.

## Vercel

Create a Vercel project from this repository and add the environment variables from `.env.example`. Connect a Postgres provider from Vercel Marketplace or use any Postgres service that gives a `DATABASE_URL`.

## Daily flow

- Speak or type a thought from the bottom capture dock.
- Tap a card to read the full note, complete a task, or delete it.
- Open the task drawer to scan active and done work.
- Notes keep the original transcript, while extracted tasks keep nearby time context such as `today`, `tomorrow`, `بكرا`, or clock times.
