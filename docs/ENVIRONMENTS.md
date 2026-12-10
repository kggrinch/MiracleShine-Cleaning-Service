# Environment commands

This guide covers the development, demonstration, and production configurations.
Environment selection is explicit in the commands; it does not depend on the
current Git branch.

## Required local configuration

Keep these existing, ignored files populated with their own environment
settings:

| Purpose | Root file | Backend file |
| --- | --- | --- |
| Development | `.env.development` | `backend/.env.development` |
| Demonstration | `.env.demonstration` | `backend/.env.demonstration` |
| Production | `.env.production` | `backend/.env.production` |

Do not overwrite a configured local file. If one is missing, use the relevant
`.env.example` only as a template, then provide that environment's existing
values from your secure configuration source. The examples do not contain
production credentials. Never commit the ignored environment files.

For Compose development, the root `.env.development` selects
`MIRACLESHINE_ENV=development` and must use `host.docker.internal` in its
database URL. Direct backend startup instead uses `backend/.env.development`
with `localhost`. The root `.env.demonstration` remains configured for Compose,
and direct backend startup uses `backend/.env.demonstration`.

The named frontend and backend commands fail if their selected environment
file is missing. Backend and Prisma commands also set an explicit environment
marker and reject a database URL whose database, host, or port does not match
the selected environment.

| Environment | Intended PostgreSQL database | Host use |
| --- | --- | --- |
| Development | `miracleshine_development` | Host-run backend uses `localhost:5432`; Compose uses `host.docker.internal:5432` |
| Demonstration | `miracleshine_demonstration` | Host-run backend uses `localhost:5432`; Compose uses `host.docker.internal:5432` |
| Production | `miracleshine_production` | Current configuration uses `localhost:5432` |

Docker Compose supports development and demonstration only. It does not
create or start a PostgreSQL database. Development selects its marker from the
root `.env.development`; demonstration defaults to its marker when the root
`.env.demonstration` is used.

## Frontend

Run these commands from `frontend`:

```powershell
npm run dev:development
npm run dev:demonstration
```

Vite runs from the frontend directory but loads the matching root environment
file: `.env.development` or `.env.demonstration`. The environment launcher
checks that the selected file exists and passes an explicit environment marker;
the Vite config rejects a mismatch between that marker and the Vite mode. The
legacy `npm run dev` remains unchanged; use the named commands for
environment-specific startup.

Build and locally preview the production frontend:

```powershell
npm run build:production
npm run preview:production
```

The production build loads the root `.env.production`; the preview serves the
already-built bundle and is not a production hosting service. The current
`.env.production` points the frontend API setting at `localhost:3000`. Confirm
that this is the intended API address before deploying the bundle to an
externally hosted production site.

## Backend

Run each command from `backend` in a separate terminal from the frontend:

```powershell
npm run start:development
npm run start:demonstration
```

For production, build first and then start the compiled server:

```powershell
npm run build
npm run start:production
```

Each named backend start command uses Node's `--env-file` option with the
matching `backend/.env.<environment>` file. It fails if the file is absent.
The environment runner sets `MIRACLESHINE_ENV` from the command name; the
backend checks the selected database before connecting.

Stop directly started frontend and backend processes with `Ctrl+C`.

## Prisma migration commands

These commands must be run from `backend`. Migration status connects to the
selected database to inspect its migration state. Migration deploy applies
pending existing migrations; it does not reset or seed data.

| Environment | Check migration status | Apply existing migrations |
| --- | --- | --- |
| Development | `npm run db:migrations:status:development` | `npm run db:migrations:deploy:development` |
| Demonstration | `npm run db:migrations:status:demonstration` | `npm run db:migrations:deploy:demonstration` |
| Production | `npm run db:migrations:status:production` | `npm run db:migrations:deploy:production` |

Review the selected environment and migration status before applying migrations.
Production migrations are deliberate production changes and should follow the
project's release approval process.

## Seed commands

The existing seed is destructive: it deletes application records and replaces
them with the scripted dataset. The demonstration seed can reset demonstration
data. Run it only when that reset is intended and the demonstration database
has been confirmed.

Run from `backend`:

```powershell
npm run db:seed:development
npm run db:seed:demonstration
```

The commands select only their corresponding database, and the seed script
refuses production. There is intentionally no production seed command. The
development seed also replaces existing application records in the development
database.

## Development database initialization and reset

The development database must already exist. From `backend`, initialize its
schema and test data with:

```powershell
npm run db:migrations:status:development
npm run db:migrations:deploy:development
npm run db:seed:development
```

To reset the development schema and repopulate it with the development seed,
stop the application first, then run from `backend`:

```powershell
npm run db:reset:development
```

Prisma prompts before resetting. The command resets only
`miracleshine_development`, reapplies its migrations, then runs the development
seed. It deletes existing development data and must not be used to reset
demonstration or production.

## Docker Compose

### Architecture

Docker Compose runs the frontend, backend, and Mailpit containers. PostgreSQL
does not run in Docker Compose: the host PostgreSQL server remains separate.
Containerized backend services connect to the host database through
`host.docker.internal`, while direct backend startup uses `localhost`.

Development and demonstration use separate database names and separate root
environment files:

- Development: `.env.development`, targeting `miracleshine_development`
- Demonstration: `.env.demonstration`, targeting `miracleshine_demonstration`

Stopping or removing Compose containers does not delete either PostgreSQL
database. Named Compose volumes cache backend/frontend dependencies and
generated files; they are not PostgreSQL data volumes.

### Prerequisites

Install Docker Desktop and start its Docker Engine before using Compose.
Verify that Docker is running:

```powershell
docker info
docker version
docker compose version
```

`docker info` should show a running Docker server. `docker version` and
`docker compose version` confirm the installed client, engine, and Compose
plugin versions.

### Start the application

Run all Compose commands from the repository root. First, confirm the services
defined by the Compose file:

```powershell
docker compose config --services
```

The project currently defines `backend`, `frontend`, and `mailpit`.

Start development and build or rebuild the application images first:

```powershell
docker compose --env-file .env.development up --build
```

Here, `up` creates or starts the Compose services, `--build` rebuilds their
images before starting, and omitting `-d` keeps the logs attached to your
terminal. Stop attached logs and containers with `Ctrl+C`.

Start development in the background:

```powershell
docker compose --env-file .env.development up --build -d
```

`-d`, or `--detach`, starts the services in the background.

Start the demonstration environment explicitly with its own environment file:

```powershell
docker compose --env-file .env.demonstration up --build
```

The equivalent detached demonstration command is:

```powershell
docker compose --env-file .env.demonstration up --build -d
```

Do not start development and demonstration Compose stacks simultaneously
unless you intentionally change their host ports or first stop the previous
stack. The default published ports are the frontend on `5173`, backend on
`3000`, SMTP on `1025`, and Mailpit's web interface on `8025`.

Compose does not create a PostgreSQL database, apply migrations, or run the
seed automatically. Initialize or change databases only with the explicit
Prisma and seed commands documented earlier.

### Monitor containers and logs

List containers managed by the current Compose project:

```powershell
docker compose --env-file .env.development ps
docker compose --env-file .env.development ps -a
```

Use `docker compose ps` to show active services and `docker compose ps -a` to
include stopped containers. The Docker commands below are environment-neutral
for listing containers:

```powershell
docker ps
docker ps -a
```

View existing logs for all services:

```powershell
docker compose --env-file .env.development logs
docker compose --env-file .env.demonstration logs
```

View logs for one service:

```powershell
docker compose --env-file .env.development logs backend
docker compose --env-file .env.development logs frontend
docker compose --env-file .env.development logs mailpit
```

Follow logs continuously by adding `-f`:

```powershell
docker compose --env-file .env.development logs -f
docker compose --env-file .env.development logs -f backend
```

The same `logs` commands work with `--env-file .env.demonstration`.

### Stop, restart, and remove containers

Stop containers without removing them:

```powershell
docker compose --env-file .env.development stop
```

Restart containers that were stopped by `stop`:

```powershell
docker compose --env-file .env.development start
```

Use `restart` to stop and immediately start already-created services:

```powershell
docker compose --env-file .env.development restart
docker compose --env-file .env.development restart backend
```

Stop containers and remove the Compose containers and project network:

```powershell
docker compose --env-file .env.development down
```

`stop` preserves containers, so `start` returns to the existing containers.
`down` removes containers and the Compose network, but it preserves named
Compose volumes. Repeating `up` recreates removed containers from the images
and configuration.

Do not use `docker compose down -v` as a routine stopping command. The `-v`
option removes named volumes; it is not needed for application shutdown and
must not be used as a database-management shortcut.

The corresponding demonstration commands use
`--env-file .env.demonstration`.

### Rebuild after configuration or dependency changes

Rebuild application images after changing Dockerfiles, package manifests,
package-lock files, or other application build inputs:

```powershell
docker compose --env-file .env.development build
docker compose --env-file .env.development build --no-cache
```

Use `--no-cache` for a clean image rebuild only when an ordinary rebuild does
not pick up the intended change.

Build and restart services in one foreground or detached command:

```powershell
docker compose --env-file .env.development up --build
docker compose --env-file .env.development up --build -d
```

After changing only runtime environment variables, rebuild is usually
unnecessary. Update the selected environment file and recreate the containers:

```powershell
docker compose --env-file .env.development up -d --force-recreate
```

## Safe command boundaries

The frontend development/build commands and `npm run build` compile assets
without connecting to PostgreSQL. Starting the backend or Compose connects to
the selected database. Prisma migration status connects read-only; migration
deploy, seed, and reset commands modify their selected database. No migration,
seed, reset, or database command is run as part of this guide's setup.

## Production deployment

Production uses `MIRACLESHINE_ENV=production` and must target
`miracleshine_production`. Do not run production initialization or migrations
until the Neon database and provider environment variables have been verified.

### Neon database

Create a Neon project and database named `miracleshine_production`. Configure
both a pooled connection for application traffic and a direct connection for
Prisma migrations. Provider hosts may use `*.neon.tech`; both URLs must include
`sslmode=require` and target port `5432`.

Configure the provider environment variables:

- `DATABASE_URL`: pooled Neon URL for runtime traffic.
- `DIRECT_DATABASE_URL`: direct Neon URL for migration commands.
- `MIRACLESHINE_ENV=production`

Do not put provider credentials or real URLs in tracked files.

### Render backend

Use the repository root as the Render Docker build context and
`backend/Dockerfile` as the Dockerfile path. Configure a Web Service with:

- `MIRACLESHINE_ENV=production`
- `DATABASE_URL` as the pooled Neon URL
- `DIRECT_DATABASE_URL` as the direct Neon URL
- `JWT_SECRET` as a long random server-only value
- `CORS_ORIGIN` as the exact Cloudflare frontend origin or comma-separated origins
- `PORT` if supplied or managed by Render
- External `SMTP_*` and `ADMIN_NOTIFICATION_EMAIL` values

Render does not need to run migrations or seeds automatically. Set the health
check path to `/api/v1`. The image listens on `0.0.0.0` and uses the platform
`PORT`.

### Cloudflare Pages frontend

Configure a Pages project with:

- Root directory: `frontend`
- Build command: `npm run build:production`
- Build output: `dist`
- `VITE_API_BASE_URL`: public backend base URL, for example the HTTPS Render URL

`VITE_API_BASE_URL` must not include database, SMTP, JWT, or administrator
credentials. The public `_redirects` fallback sends direct frontend route
requests to `index.html`; external API requests remain independent.

### Production Prisma migrations

Run migration commands locally only after explicitly selecting the production
environment and configuring the direct Neon URL:

```powershell
cd backend
npm run db:migrations:status:production
npm run db:migrations:deploy:production
```

The migration scripts require `DIRECT_DATABASE_URL` and refuse to continue
unless it is valid and targets `miracleshine_production` with SSL. These
commands use `migrate status` and `migrate deploy`; they do not reset or seed
production.

### Production administrator and default services

After migrations and with a manually reviewed environment, provide the
administrator values and run one explicit bootstrap command:

```powershell
cd backend
npm run admin:bootstrap:production
```

It requires `MIRACLESHINE_ENV=production`, `DATABASE_URL`,
`ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
The command refuses to bootstrap if another administrator already exists.
It does not run during backend startup.

Restore or review default MiracleShine services through the existing
administrator-only `POST /api/v1/admin/services/reset-defaults` endpoint after
signing in. This endpoint upserts the canonical catalog and is not a demo seed.

### SMTP, domains, and future deployments

Configure external SMTP with `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `ADMIN_NOTIFICATION_EMAIL`.
Mailpit is local-only. Configure custom domains and HTTPS in provider
dashboards, then update `CORS_ORIGIN` and `VITE_API_BASE_URL` to the final
HTTPS origins.

For future deployments, build and test locally, deploy only the application,
apply committed Prisma migrations explicitly with the direct production URL,
and never run a reset or demo/development seed in production.
