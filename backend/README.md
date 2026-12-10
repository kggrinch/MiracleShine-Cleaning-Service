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

For direct development startup, use `backend/.env.development` and run:

```bash
npm run start:development
```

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

The root development file selects the development marker and uses
`host.docker.internal` for the database connection from the container; the
backend development file uses `localhost` for direct startup. The root
demonstration file continues to target the existing demonstration database.
Compose does not start a database container or apply migrations or seed data at
startup.

For start, stop, logs, rebuild, and container monitoring commands, use the
[Docker Compose section](../docs/ENVIRONMENTS.md#docker-compose).

The generic `.env.example` is a template, not a demonstration credential file.
Never put production credentials in tracked files.

## Database initialization and reset

The development database must already exist. From `backend`, inspect and apply
its existing migrations and seed test data:

```bash
npm run db:migrations:status:development
npm run db:migrations:deploy:development
npm run db:seed:development
```

The seed command is destructive: it replaces application records in the
selected database. To reset the development schema, reapply migrations, and
run the configured development seed, stop the application first and run:

```bash
npm run db:reset:development
```

Prisma prompts before resetting. The command then explicitly runs the
development seed. This deletes development data; the environment guard
requires the development database target.

The demonstration seed remains a separate explicit command:

```bash
npm run db:seed:demonstration
```

It can reset demonstration data and is limited to
`miracleshine_demonstration`. There is no production seed command. See the
environment guide for safeguards and all environment-specific commands.

## Production initialization

Production migrations require a direct Neon URL in `DIRECT_DATABASE_URL` and
must use `npm run db:migrations:deploy:production`. Production administrator
bootstrap is a separate explicit command:

```bash
npm run admin:bootstrap:production
```

It requires production environment variables and refuses a production database
with an existing administrator. It does not run automatically.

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
