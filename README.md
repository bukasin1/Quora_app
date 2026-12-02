# Quorum

A full-stack community Q&A app in the style of Quora and Stack Overflow. Visitors browse and search questions by category. Members ask and answer with Markdown, vote, accept the best answer, and manage a profile with an uploaded photo.

**Stack:** React 19 · TypeScript · Vite · TanStack Query · Tailwind CSS 4 · Node.js · Express 5 · PostgreSQL · Prisma · Zod · Nodemailer · sharp · Vitest · Playwright · GitHub Actions · Docker

![Question feed](docs/screenshots/feed.png)

> **Demo account** (created by `pnpm db:seed`): `demo@quorum.dev` / `Password123`. The sign-in page has a one-click button for it.

## Features

**Questions and answers**

- Public feed with **Newest**, **Top** and **Unanswered** tabs, category filters, full-text search and pagination, all kept in the URL so views can be shared.
- Ask and edit questions in Markdown, with a live preview. Titles must be phrased as questions.
- Answer, edit and delete. Markdown is rendered without raw HTML, so user content cannot inject markup.
- Up/down votes with **optimistic updates**: the score changes instantly and rolls back if the request fails. Authors cannot vote on their own posts.
- The asker can **accept** an answer; accepted answers are pinned first and highlighted in the feed.

**Accounts**

- Email/password sign-up with **email verification**. Unverified members can browse but not post.
- **Forgot/reset password** via single-use emailed links. Only a SHA-256 hash of each token is stored, links expire, and a reset signs out every other session.
- Profile pages with reputation (total votes received), questions and answers.
- **Avatar upload**: images are resized to 256×256 WebP with sharp, which also strips metadata (such as GPS) and rejects files that are not images. They are stored in Postgres and served with immutable cache headers.
- "Sign out everywhere" through a per-user token version in the JWT.

**Engineering**

- One set of Zod schemas validates forms in the browser and requests on the API. Server field errors are mapped back onto the form inputs.
- HTTP-only `SameSite=Lax` session cookie, bcrypt (12 rounds), and a constant-time login path for unknown emails.
- Vote counts are stored on each question and answer. Each vote change runs in a transaction that locks the row, so concurrent clicks cannot double-count (there is a test for this).
- Helmet, CORS allow-list, rate-limited auth routes, structured logging with cookies redacted.
- Responsive layout, keyboard-accessible menus and tabs, and loading, empty and error states throughout.

## Screenshots

| Question with accepted answer              | Ask with Markdown preview                                                    |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| ![Question](docs/screenshots/question.png) | ![Ask](docs/screenshots/ask.png)                                             |
| **Profile**                                | **Mobile**                                                                   |
| ![Profile](docs/screenshots/profile.png)   | <img src="docs/screenshots/mobile-feed.png" alt="Mobile feed" width="260" /> |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>React Router · TanStack Query<br/>React Hook Form + Zod]
  end
  subgraph API[Node.js API · Express 5]
    AUTH[Cookie session + JWT]
    REST[REST routes /api/*]
    MAIL[Mailer<br/>SMTP · log · memory]
    IMG[sharp avatar pipeline]
  end
  SHARED[[packages/shared<br/>Zod schemas · DTO types]]
  DB[(PostgreSQL via Prisma)]

  UI -- fetch + cookie --> REST
  REST --> AUTH
  REST --> MAIL
  REST --> IMG
  REST --> DB
  SHARED -.-> UI
  SHARED -.-> REST
```

```
apps/
  api/   Express + Prisma API
    prisma/            schema, migrations, demo seed
    src/modules/       auth · users (me, profiles, avatars) · categories · questions (+ answers, votes)
    src/lib/           mailer, single-use email tokens, serializers
    test/              Vitest + Supertest against a real Postgres
  web/   React + Vite SPA
    src/features/      auth · questions · users
    e2e/               Playwright end-to-end tests
packages/
  shared/              Zod schemas and types used by both apps
```

**Data model:** `User` has an optional `Avatar`, and has `EmailToken`s for verification and password resets. A `Question` belongs to a `Category` and an author, and has many `Answer`s plus an optional `acceptedAnswer`. `QuestionVote` and `AnswerVote` use a composite key (`userId`, target id), so each user has at most one vote per post. See [`schema.prisma`](apps/api/prisma/schema.prisma).

## API overview

| Method               | Path                                                        | Auth              | Description                                            |
| -------------------- | ----------------------------------------------------------- | ----------------- | ------------------------------------------------------ |
| POST                 | `/api/auth/register` · `/login` · `/logout` · `/logout-all` | –                 | Sessions                                               |
| POST                 | `/api/auth/verify-email` · `/resend-verification`           | –                 | Email verification                                     |
| POST                 | `/api/auth/forgot-password` · `/reset-password`             | –                 | Password reset (always 204, no account probing)        |
| GET                  | `/api/auth/me`                                              | member            | Current user                                           |
| PATCH                | `/api/me`                                                   | member            | Update name, bio, location                             |
| PUT / DELETE         | `/api/me/avatar`                                            | member            | Upload (multipart) / remove photo                      |
| GET                  | `/api/users/:username` (`/answers`, `/avatar`)              | public            | Profile, answers, avatar image                         |
| GET                  | `/api/categories`                                           | public            | Categories with question counts                        |
| GET / POST           | `/api/questions`                                            | public / verified | List (`category`, `author`, `q`, `sort`, `page`) / ask |
| GET / PATCH / DELETE | `/api/questions/:id`                                        | public / author   | Detail with answers / edit / delete                    |
| PUT                  | `/api/questions/:id/vote` · `/api/answers/:id/vote`         | member            | `{ value: -1 \| 0 \| 1 }`                              |
| PUT                  | `/api/questions/:id/accepted-answer`                        | author            | Accept or clear an answer                              |
| POST                 | `/api/questions/:id/answers`                                | verified          | Answer                                                 |
| PATCH / DELETE       | `/api/answers/:id`                                          | author            | Edit / delete answer                                   |

Errors look like `{ "error": { "code": "BAD_REQUEST", "message": "Validation failed", "details": { "title": ["Phrase your title as a question"] } } }`.

## Running locally

Requirements: Node.js 22+, pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
docker compose up -d db
cp apps/api/.env.example apps/api/.env
pnpm db:migrate
pnpm db:seed
pnpm dev            # API on :4000, web on http://localhost:5173
```

With `MAIL_TRANSPORT=memory` (the default in `.env.example`) emails are not sent. They are logged and kept in an inbox at `GET /api/dev/outbox`, so you can copy verification and reset links from there. The outbox is disabled when `NODE_ENV=production`; set `MAIL_TRANSPORT=smtp` and `SMTP_URL` to send real email.

## Testing

```bash
pnpm test        # API integration tests (real Postgres), shared schema tests, React component tests
pnpm test:e2e    # Playwright: browsing, sign-up → verify → ask → answer → vote → accept, password reset, avatar upload
pnpm lint && pnpm typecheck && pnpm format:check
```

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs all of the above against a Postgres service on every push and pull request.

## Deployment

A [`Dockerfile`](Dockerfile) builds one image in which the API also serves the React app (one origin, so the cookie stays first-party). The [Render blueprint](render.yaml) creates the web service and a PostgreSQL database. Migrations run on start.

| Variable                                  | Purpose                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `DATABASE_URL`                            | PostgreSQL connection string                           |
| `JWT_SECRET`                              | At least 16 characters                                 |
| `APP_URL`                                 | Public URL used in email links                         |
| `MAIL_TRANSPORT`, `SMTP_URL`, `MAIL_FROM` | Email delivery                                         |
| `CORS_ORIGINS`                            | Comma-separated allowed origins                        |
| `TRUST_PROXY`                             | Reverse-proxy hops in front of the API (`1` on Render) |

## History

This repo started as a bootcamp team project ("Quora app") built with Express, EJS, Bootstrap and MongoDB. This version is a ground-up rewrite with a React client, a typed REST API, a relational schema and automated tests. The original code is still in the Git history.
