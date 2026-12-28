# GoBus backend (REST API)

Node.js (ESM) + Express 5 + MongoDB (Mongoose) API for the GoBus website (`frontend/`) and admin
panel (`admin/`). The contract (models, routes, envelopes, env vars) is `../ARCHITECTURE.md`.

## Setup

```bash
cd backend
npm install
cp .env.example .env     # already created; fill in the empty values
npm run dev              # nodemon server.js       -> http://localhost:4000/api/v1
```

The server starts even with an empty `.env`:

| Missing | Effect |
|---|---|
| `MONGODB_URI` | `/health` reports `db: "disconnected"`; DB routes return `503 db_unavailable` |
| `JWT_SECRET` | `/auth/*` and `/admin/*` return `503 auth_not_configured` (nothing is signed with an empty secret) |
| `GOOGLE_CLIENT_ID` | `POST /auth/google` returns `503 google_not_configured` |
| `SMTP_HOST` | emails are skipped with a warning log; form submissions still succeed |
| `REVALIDATE_SECRET` / `FRONTEND_REVALIDATE_URL` | frontend revalidation is skipped |
| `MOOVS_API_TOKEN` | `POST /admin/quotes/:id/moovs` returns `503 moovs_not_configured` |

Scripts: `npm run dev` (nodemon: restarts when code or `.env` changes), `npm start` (production), `npm run seed`,
`npm run seed:fresh`, `npm run check` (syntax-checks every `.js` file).

## Folder map

```
backend/
├─ server.js            entry: middleware stack, route mounting, graceful shutdown
├─ config/              env.js (validated env + defaults), db.js (Mongoose connect)
├─ models/              Service, TripOption, Faq, Area, Review, Post, Settings, Quote, Message, AdminUser
├─ middleware/          auth.js (requireAuth, requireRole), validate.js (zod), rateLimit.js,
│                       guards.js (requireDb, requireAuthConfig, honeypot, cache headers), error.js
├─ validators/          zod schemas: content (create + partial update), settings, quote, message, auth
├─ controllers/         crud.js (factory for the 6 content resources), content, settings,
│                       quotes, messages, stats, users, auth
├─ routes/              public.js, auth.js, admin.js  (mounted under API_PREFIX)
├─ services/            mailer.js (Nodemailer + templates), revalidate.js, moovs.js
├─ utils/http.js        ApiError, envelope helpers, pagination
├─ scripts/             seed.js, check.js
└─ data/seed/           JSON exported from the current static site
```

## Responses

- Success: `{ "data": ..., "meta": { "page", "limit", "total" } }` (`meta` on paged lists)
- Error: `{ "error": { "code", "message", "details"? } }`
  Codes: `validation_error`, `invalid_json`, `invalid_id`, `not_found`, `unauthorized`,
  `invalid_token`, `token_expired`, `forbidden`, `duplicate_key`, `conflict`, `rate_limited`,
  `db_unavailable`, `auth_not_configured`, `google_not_configured`, `moovs_not_configured`,
  `moovs_error`, `moovs_phone_required`, `internal_error`.
- Documents include both `_id` and `id`.

## Routes (base `/api/v1`)
  
### Public (GETs send `Cache-Control: no-store`)

| Method | Path | Notes |
|---|---|---|
| GET | `/hello` | `{data:{message, time}}`: quick check that the API is up |
| GET | `/health/db` | pings MongoDB: `200` with `{data:{configured, state, connected, name, pingMs}}`, `503` when not connected |
| GET | `/health` | `{data:{status, db, uptime}}`, never cached |
| GET | `/settings` | singleton |
| GET | `/agent` | chat agent (`title`, `status`, `active`) |
| GET | `/services` | `?featured=true` |
| GET | `/services/:slug` | 404 if missing/unpublished |
| GET | `/trip-options` | |
| POST | `/geocode` | `{q}` → `[{title, sub, lat, lon}]`: suggestions in Chicagoland. Google Places when `GOOGLE_MAPS_API_KEY` is set (`meta.source: google`, no coordinates), otherwise US Census street addresses |
| GET | `/pricing` | |
| GET | `/faqs` | `?category=` |
| GET | `/areas` | `{data:{areas, counties}}` |
| GET | `/reviews` | |
| GET | `/posts` | `?page&limit`, newest first, no `body` |
| GET | `/posts/:slug` | full post |
| POST | `/quotes` | rate limit → honeypot → zod → DB check → save → emails. `201 {data:{id}}` |
| POST | `/contact` | same pipeline, saves a Message |

Public lists return only `published: true`, sorted by `order`. Form order: validation runs
**before** the DB check, so a bad body gets `400` even without a database.

Quote body: `tripType` (`one-way|round-trip|hourly`; labels like "Round trip" are accepted),
`pickup`, `pickupCoords`, `drop`, `dropCoords`, `date` (YYYY-MM-DD), `time` (`HH:mm` or `9:00am`,
stored as 24h), `returnDate`, `returnTime`, `hours`, `stops`, `passengers`, `name`, `email`,
`phone`, `service`, `notes`, `source` (`hero|calendar`), optional `page`, honeypot `website`.
Rules: one-way/round-trip need `drop`; round-trip needs `returnDate` + `returnTime` (after the
pickup); hourly needs `hours`.

### Auth

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/google` | `{credential}` → `{data:{token, user}}` |
| POST | `/auth/dev-login` | `{email}`; only when `NODE_ENV=development` and `ALLOW_DEV_LOGIN=true` (404 otherwise) |
| GET | `/auth/me` | Bearer token → current user |

### Admin (`Authorization: Bearer <jwt>`)

`:resource` = `services`, `trip-options`, `faqs`, `areas`, `reviews`, `posts`, `pricing`

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/stats` | `{quotes:{new,total}, messages:{new,total}, content:{...}}` |
| GET | `/admin/:resource` | all items, `?q=&page=&limit=&published=` |
| POST | `/admin/:resource` | create (`order` defaults to last + 1) |
| GET | `/admin/:resource/:id` | |
| PATCH | `/admin/:resource/:id` | partial update |
| DELETE | `/admin/:resource/:id` | |
| PATCH | `/admin/:resource/reorder` | `{ids:[...]}` → `order = index + 1` |
| GET / PUT | `/admin/agent` | chat agent, with the private `persona` |
| GET / PUT | `/admin/settings` | PUT merges provided fields (`about` is replaced as a whole) |
| GET | `/admin/quotes` | `?status&q&page&limit` |
| GET / PATCH / DELETE | `/admin/quotes/:id` | PATCH `{status, adminNotes}` |
| POST | `/admin/quotes/:id/moovs` | push to Moovs (409 if already pushed) |
| GET | `/admin/messages` | `?status&q&page&limit` |
| GET / PATCH / DELETE | `/admin/messages/:id` | PATCH `{status}` |
| GET / POST | `/admin/users` | owner only |
| GET / PATCH / DELETE | `/admin/users/:id` | owner only; the last active owner cannot be demoted, deactivated or deleted |

After every content create/update/delete/reorder and settings PUT the API calls
`POST FRONTEND_REVALIDATE_URL` with `x-revalidate-secret` and `{tags:["<resource>"]}`
(fire-and-forget; a settings change that touches `counties` also revalidates `areas`).

## Seeding

```bash
npm run seed            # load data/seed/*.json into collections that are still empty (admin edits are kept)
npm run seed -- --force # overwrite: put the original text back over existing items
npm run images          # copy all content images to Cloudinary and save the new links in MongoDB
npm run seed:fresh      # wipe content collections first (quotes, messages, users are kept)
```

Seeded fields are overwritten on each run; items created in the admin panel are untouched.
Seed data is validated with the same zod schemas as the admin API before writing.

## Adding an admin

1. Put the Google email in `ADMIN_EMAILS` (comma list). On first Google sign-in it is created
   as an active `owner`. `npm run seed` also creates these users.
2. Afterwards an owner can add `editor` / `owner` users in the admin panel (`/admin/users`).
3. Before Google is configured: set `ALLOW_DEV_LOGIN=true` (development only) and call
   `POST /api/v1/auth/dev-login {"email": "<an ADMIN_EMAILS address>"}`.

Editors can manage content, quotes and messages; only owners can manage users.

## Vercel

`server.js` exports the Express app for Vercel and only opens a port elsewhere. The database connects on the
first request, and emails / website refreshes run through `waitUntil`. Uploads are limited to 4 MB (Vercel's
request limit is 4.5 MB). Set the variables from `.env.example` in the Vercel project, then redeploy.
