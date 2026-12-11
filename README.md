# Announcements REST API

A Node.js homework project: a JSON API for an announcements board with authentication, pagination, search and ownership checks. No frontend is required.

## Stack

Node.js 22 (22.12+), TypeScript, Express 5, PostgreSQL, Prisma 7, Zod, bcrypt, JWT, Swagger/OpenAPI.

## Getting started (Windows / PowerShell)

Install Node.js 22 LTS (22.12 or newer), Git and Docker Desktop. Start Docker Desktop and open this folder in VS Code. If PostgreSQL is already installed, Docker is optional: create an `announcements` database and adjust `DATABASE_URL` accordingly.

```powershell
npm ci
Copy-Item .env.example .env
```

Generate a random signing secret:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the output into `.env` as `JWT_SECRET`, replacing `replace_with_a_random_secret`. The Docker database settings are already in `.env.example`. Do not commit `.env`.

```powershell
docker compose up -d --wait
npm run prisma:deploy
npm run prisma:generate
npm run typecheck
npm run dev
```

`prisma:deploy` applies the included SQL migration. `prisma:migrate` is available when changing the schema. Prisma 7 needs a separate client generation step.

Open [Swagger UI](http://localhost:3000/api-docs/). JSON specification: [openapi.json](http://localhost:3000/openapi.json). For Linux/macOS use `cp .env.example .env` instead of `Copy-Item`.

## API

| Method | Path | Access | Success |
|---|---|---|---|
| POST | `/auth/register` | Public | 201 |
| POST | `/auth/login` | Public | 200 |
| POST | `/auth/refresh` | Public | 200 |
| POST | `/auth/logout` | Bearer | 204 |
| GET | `/auth/me` | Bearer | 200 |
| GET | `/announcements` | Public | 200 |
| GET | `/announcements/:id` | Public | 200 |
| POST | `/announcements` | Bearer | 201 |
| PATCH | `/announcements/:id` | Owner | 200 |
| DELETE | `/announcements/:id` | Owner | 204 |

List query: `search` (case-insensitive title substring), `sort` (`newest` or `oldest`, default `newest`), `page` (positive integer, default 1). 10 items per page.

Register: username 3–30 characters, valid email, password 6+ characters (max 72 UTF-8 bytes for bcrypt), name 2+ characters. Login accepts `username` and `password`. Announcement: title 5–50 characters, description 10+ characters, positive numeric price, category `sale`, `service`, `job` or `other`. PATCH uses the same rules, but requires at least one recognized field.

## Swagger walkthrough

1. Execute `POST /auth/register` with a unique username and email. Copy the `accessToken` from the response.
2. Click **Authorize** and paste the token without the `Bearer ` prefix. Execute `GET /auth/me`.
3. Create an announcement via `POST /announcements` using the example JSON. Save the returned ID.
4. Try `GET /announcements`, `GET /announcements/{id}`, `PATCH /announcements/{id}`, and `DELETE /announcements/{id}`.
5. Execute `POST /auth/refresh` using the refresh token from the most recent register/login/refresh response. Copy the new tokens, re-authorize Swagger, and verify that reusing the old refresh token returns 401.
6. Execute `POST /auth/logout`; the refresh token will no longer work. The already-issued access token remains valid until its 15-minute expiration (stateless JWT).

## Automated API checks

With the database and server running, open a second terminal and execute:

```powershell
npm test
```

The integration test exercises the ten endpoints, JWT lifetimes, token rotation, validation, ownership, sorting, pagination, and the OpenAPI specification. It creates two uniquely named test users and removes its test announcements on completion; use a local test database, not production. Optional `API_URL` can override the local server URL.

## Project layout

- `app.ts` — Express server and centralized error handler
- `prisma/` — schema, database client and initial migration
- `src/controllers/` — authentication and announcement logic
- `src/middleware/` — bearer authentication and Zod validation
- `src/validators/` — schemas for requests and responses
- `src/routes/` — routes and OpenAPI registrations
- `src/openapi.ts` — documentation configuration
- `tests/` — HTTP integration test

One active refresh token per user is enforced by a unique constraint. Registration and token rotation are transactional. JWT IDs prevent identical tokens being issued within the same second. Passwords are stored as bcrypt hashes and never exposed in API responses.

## Submission

Publish the project root (the folder containing `package.json`) to GitHub. Commit the Prisma schema and migration, `package-lock.json`, `.env.example` and README. Exclude `.env`, `node_modules` and `generated`. Submit both the GitHub URL and the source ZIP in the LMS. No cloud deployment or frontend is required by the homework instructions.
