# MiracleShine-Cleaning-Service


## MiracleShine Cleaning Platform


## Description


## Technologies


## Architecture


## Getting Started

### Local development with Docker

Docker Compose starts PostgreSQL, the NestJS API, the Vite frontend, and Mailpit for local development. No `.env` file is required to start the application.

The root `.env.example` is for local Docker Compose overrides. `backend/.env.example` is for running the NestJS API directly on your host with local services. Neither file is a deployment template: configure demo and production values separately in their hosting services, and keep secrets out of frontend `VITE_` variables.

```bash
docker compose up --build
```

Open the frontend at <http://localhost:5173>, the API at <http://localhost:3000>, and Mailpit at <http://localhost:8025>. PostgreSQL is available to host tools at `localhost:5433`; containers connect to it at `db:5432`. Source files are mounted into the app containers, so frontend and backend changes are picked up while developing. The API applies checked-in Prisma migrations when it starts.

To receive local email notifications, copy `.env.example` to `.env` and set `ADMIN_NOTIFICATION_EMAIL` to an address you can access. Docker Compose sends email through Mailpit, which captures messages without delivering them externally. View captured quote and contact notifications in the Mailpit inbox. For a real SMTP provider, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, and `ADMIN_NOTIFICATION_EMAIL`; set `SMTP_USER` and `SMTP_PASSWORD` when the provider requires authentication. Keep real credentials only in the ignored `.env` file or deployment secrets.

When running the API directly on your host rather than in Docker, use the SMTP settings in `backend/.env.example` (`SMTP_HOST=localhost`) to connect to the Compose Mailpit service.

### Environment files and variables

| File | Purpose |
| --- | --- |
| Root `.env` | Local Docker Compose overrides. Compose passes selected values into containers. Keep actual credentials here; it is ignored by Git. |
| Root `.env.example` | Safe local Compose defaults and variable names. Compose constructs the backend `DATABASE_URL` from `POSTGRES_*`; a root `.env` `DATABASE_URL` is not used by the current Compose configuration. |
| `backend/.env` | Local settings for running the NestJS API directly on the host. Compose supplies its own backend environment and does not load this file as an `env_file`. |
| `backend/.env.example` | Direct-host backend defaults, including the Compose-published PostgreSQL port. |
| `backend/.env.demo` | Optional, ignored credentials/configuration for the explicit demo seed only. Create it from `backend/demo.env.example` when the separate demo database is ready. |
| `backend/demo.env.example` | Safe demo-seed template; it contains no database credentials or seed password. |
| Frontend `.env.local` | Not required for local development: the API client defaults to `http://localhost:3000`. If you need a different API address when running Vite directly, use `VITE_API_BASE_URL`; Compose reads that value from the root `.env`. |

For Compose, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` identify the local database; `POSTGRES_PORT`, `BACKEND_PORT`, and `FRONTEND_PORT` configure host ports. `CORS_ORIGIN` and `JWT_SECRET` configure the API. Archive retention values and SMTP settings are optional because local defaults are supplied. Set `ADMIN_NOTIFICATION_EMAIL` if you want to inspect notifications in Mailpit. `DEV_SEED_PASSWORD` is needed only for the explicit development seed; Compose reads it from the root `.env`. `APP_ENV`, `SEED_TARGET`, and the expected database identity values are supplied by Compose and should not be set manually.

The backend's `DATABASE_URL`, `PORT`, `CORS_ORIGIN`, and `JWT_SECRET` are the direct-host runtime settings. `ARCHIVE_AFTER_DAYS`, `DELETE_ARCHIVED_AFTER_DAYS`, and `SMTP_*` are optional local settings. The one-time administrator bootstrap additionally reads `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`; provide them only to the bootstrap process, and do not retain the password in a long-lived environment file.

#### Values to configure later (not configured in this phase)

| Service | Future configuration |
| --- | --- |
| Neon | Create a database separate from development and demo. Its connection details will be supplied to the backend as `DATABASE_URL`; the exact pooled/runtime versus direct/migration URLs will be decided in Phase 3 after checking Prisma 7 and Neon compatibility. |
| Render | Configure `NODE_ENV=production`, `CORS_ORIGIN`, a newly generated `JWT_SECRET`, Neon `DATABASE_URL`, and any chosen archive/email settings. Render supplies `PORT`. Configure `ADMIN_NOTIFICATION_EMAIL` if notifications are enabled. Keep first-admin `ADMIN_*` values out of the long-lived service environment. |
| Resend | The current backend implements Nodemailer SMTP and reads `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD`, and `ADMIN_NOTIFICATION_EMAIL`. It does not currently read a Resend API key. Phase 3 must confirm a supported delivery method before configuring Resend or changing email code. |
| Cloudflare Pages | Set `VITE_API_BASE_URL` to the public backend API base URL. It is embedded in the frontend build and is public; never put credentials or other secrets in `VITE_*` variables. |
| GitHub Actions | `CI` is consumed by Playwright and is set by GitHub Actions. Ordinary CI should not need production secrets. |

### Seed development sample data (manual)

Set `DEV_SEED_PASSWORD` in the ignored root `.env` file before starting Compose. It must be at least 12 characters and no more than 72 UTF-8 bytes. The sample admin and customer accounts use this local-only password.

```bash
docker compose run --rm backend npm run seed:dev
```

Run it after the development Compose stack has started and applied migrations. This one-off Compose command replaces all rows in the local `reviews`, `contact_messages`, `quote_requests`, `services`, and `users` tables, then creates the sample accounts, catalog, quotes, messages, and review. It does not run during normal Compose startup or run the backend service's startup command. The command checks the configured URL against the expected Compose database and verifies the connected database name, user, and port. It refuses non-development environments or any other target. Never run it against demonstration or production data.

### Seed demonstration sample data (manual)

The demo seed uses a separate database connection and a separate password. The ignored `backend/.env.demo` is created locally with blank credential fields. If it is absent on another checkout, copy `backend/demo.env.example` to that path without overwriting an existing file, then set the demo database URL, exact expected Neon host and database user, and `DEMO_SEED_PASSWORD`. The expected database name must remain `miracleshine_demo`; use a different name for production.

```powershell
if (-not (Test-Path backend\.env.demo)) { Copy-Item backend\demo.env.example backend\.env.demo }
notepad backend\.env.demo
Set-Location backend
npm run seed:demo
Set-Location ..
```

Run this with Node.js 22.6 or newer and a demo database whose schema has already been migrated; the seed does not run migrations. The demo seed verifies the configured target and connected PostgreSQL identity before writing. It does not delete records, but reruns refresh the four reserved users (including their password hashes), nine named services, three fixed-ID quotes, two fixed-ID messages, and one fixed-ID review. Other records are left unchanged. Keep demo credentials in the ignored `.env.demo`, never in the repository. Neither seed command runs automatically during Compose startup.

To stop the development environment, run `docker compose down`. To also remove the local database and dependency volumes, run `docker compose down --volumes`.

Compose provides development-only database credentials and a development JWT secret by default. Override them through a root `.env` file if needed; do not reuse these defaults outside local development.

## Features


## Roadmap


Copyright (c) 2026 MiracleShine Cleaning Service. All rights reserved.  This source code is proprietary and confidential. Unauthorized copying, modification, distribution, or use is prohibited.
