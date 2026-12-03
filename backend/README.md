# MiracleShine Cleaning Service Backend

NestJS REST API for the MiracleShine website.

## Runtime

- Base URL: `http://localhost:3000/api/v1`
- Health: `GET /api/v1`
- Database: PostgreSQL through Prisma
- Authentication: HS256 bearer JWT plus bcrypt password hashing
- Validation: global Nest `ValidationPipe` with DTO whitelisting and transformation
- HTTP middleware: CORS, Helmet, and gzip compression

## Modules

- `auth`: registration, login, current-user lookup, optional authentication, and role guards
- `users`: account profile/password changes and protected administrator provisioning
- `services`: public catalog and administrator catalog management
- `quote-requests`: quote submission, ownership, cancellation, and lifecycle status
- `contact-messages`: website submissions and protected administrator handling
- `reviews`: completed-quote reviews and administrator moderation
- `archive`: scheduled archival and deletion of finalized records
- `prisma`: PostgreSQL connection lifecycle

## Quote workflow

Quote requests use the existing statuses:

`PENDING` -> `SENT` -> `REJECTED`

Quote submissions may include an optional preferred date and time. These are
customer preferences for follow-up only; they do not create an appointment,
reserve a calendar slot, or confirm cleaning.

Guests may submit without an account. When a valid bearer token is supplied,
the request is associated with the account resolved by the optional auth guard;
client-supplied ownership and status fields are ignored. Service IDs must refer
to an active catalog service.

## Reviews

Each review is an independent record owned optionally by an authenticated customer. New reviews begin in `PENDING`, customers may submit multiple reviews, and only approved reviews are visible publicly.

## Setup

`backend/.env.example` is for running the NestJS API directly on your host with local services. Its database URL matches the root Compose defaults and host-published PostgreSQL port `5433`. Docker Compose uses the root `.env.example` for local overrides and supplies container settings itself; it does not load `backend/.env`. Do not use either local template for demonstration or production credentials; configure those separately in the hosting services.

When running the API directly on your host, copy `.env.example` to `.env` and configure:

- `DATABASE_URL`
- `PORT`
- `CORS_ORIGIN`
- `JWT_SECRET`

`JWT_SECRET` must be at least 32 bytes and must not use the placeholder value.
`CORS_ORIGIN` should list the local frontend origins. Archive and SMTP settings
are optional; see the example file for local Mailpit defaults. The explicit
Compose development seed reads `DEV_SEED_PASSWORD` from the root `.env`, not
from `backend/.env`.

The one-time `npm run admin:bootstrap` command also reads
`ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
Supply these only to that process; do not leave the administrator password in a
long-lived environment file.

## Change password

`PATCH /api/v1/users/me/password` requires the caller's bearer JWT and accepts
`currentPassword`, `newPassword`, and `confirmNewPassword`. The account ID comes
from the verified token; customers must choose a password of at least 8
characters and administrators at least 12. New passwords are bcrypt-hashed
before the existing `users.password_hash` field is updated. Password changes
do not revoke existing JWTs; sessions remain valid until their one-hour token
expiration.

For local Docker development:

```bash
docker compose up --build
```

For migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

## Finalized record cleanup

The backend runs a cleanup job daily at midnight UTC. Rejected quote requests,
closed contact messages, and rejected reviews are archived after 30 days without
a status change, then permanently deleted 90 days after archival. Archived
records are excluded from active admin lists and approved public reviews.
Pending, new, approved, and otherwise active records are not eligible.
Admins can also view closed contact messages and archive one immediately; this
starts its 90-day deletion retention period.

Set `ARCHIVE_AFTER_DAYS` and `DELETE_ARCHIVED_AFTER_DAYS` to positive integer
day counts to change the defaults. Docker Compose passes these settings to the
backend.

## Sample data

Compose applies checked-in migrations at backend startup, but never seeds data.
To explicitly replace all development application data with the sample records,
set `DEV_SEED_PASSWORD` in the ignored root `.env` file and run this from the
repository root after the development Compose stack has started and applied
migrations:

```bash
docker compose run --rm backend npm run seed:dev
```

This resets every row in `reviews`, `contact_messages`, `quote_requests`,
`services`, and `users`. It checks `NODE_ENV`, `APP_ENV`, and `SEED_TARGET`, then
checks the configured URL's host/name/user/port against the expected values
and verifies the connected database name/user/port before making changes. It
refuses to run unless its target is the local Compose database.

For the separate demo database, fill in the ignored `.env.demo` with its
demo-only database URL, expected Neon host/user, and `DEMO_SEED_PASSWORD`. If
the file is absent, copy `demo.env.example` to `.env.demo` first without
overwriting an existing configured file. Run from the `backend` directory with
Node.js 22.6 or newer:

```bash
npm run seed:demo
```

The demo seed requires `APP_ENV=demo`, an explicit `SEED_TARGET=demo`, a Neon
hostname, and the database name `miracleshine_demo`. The demo schema must
already have been migrated; seeding does not run migrations. It also verifies
the connected database name, user, and port. It never deletes records. On each
run it upserts users by `admin@example.com`, `alex.morgan@example.com`,
`jamie.taylor@example.com`, and `sam.jordan@example.com`; services by the nine
names in `prisma/seed-data.ts`; quotes, messages, and the review by their fixed
seed IDs. Matching sample records are refreshed, including user password
hashes; all other records are left unchanged.

Both commands require their own configured password, do not print credentials
or account identifiers, and are manual operations only. Do not use either seed
command with production credentials or a production database.
