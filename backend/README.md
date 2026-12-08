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

See the [environment commands guide](../docs/ENVIRONMENTS.md) for frontend and
backend startup, migration, and seed commands for all three environments.

For direct demonstration startup, use the ignored
`backend/.env.demonstration` file and run:

```bash
npm run start:demonstration
```

The named backend and Prisma commands explicitly load their matching
environment files. The environment runner sets `MIRACLESHINE_ENV`; the API and
Prisma safety check then require the selected environment's exact database,
approved host, and port before connecting. This applies to development,
demonstration, and production.

For Docker Compose, run from the repository root with
`docker compose --env-file .env.demonstration up --build`. The root
demonstration environment URL must use `host.docker.internal` so the backend
container reaches the host PostgreSQL server. Compose does not start a database
container and does not apply migrations or seed data at startup. Check and
apply demonstration migrations explicitly with
`npm run db:migrations:status:demonstration` and
`npm run db:migrations:deploy:demonstration` from `backend` when needed.

The generic `.env.example` is a template, not a demonstration credential file.
Never put production credentials in tracked files.

## Database seeding

The seed commands are explicit and destructive: each replaces application
records in its selected database. Run from `backend` only when that reset is
intended:

```bash
npm run db:seed:development
npm run db:seed:demonstration
```

The demonstration seed is limited to `miracleshine_demonstration`; there is no
production seed command. See the environment guide for details and safeguards.

## Change password

`PATCH /api/v1/users/me/password` requires the caller's bearer JWT and accepts
`currentPassword`, `newPassword`, and `confirmNewPassword`. The account ID comes
from the verified token; customers must choose a password of at least 8
characters and administrators at least 12. New passwords are bcrypt-hashed
before the existing `users.password_hash` field is updated. Password changes
do not revoke existing JWTs; sessions remain valid until their one-hour token
expiration.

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
