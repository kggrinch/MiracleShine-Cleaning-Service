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
Prisma migrations. Both URLs must use an approved Neon PostgreSQL hostname,
require `sslmode=require`, and target port `5432`.

Configure these **runtime** environment variables in Render:

- `DATABASE_URL`: pooled Neon URL for runtime traffic.
- `NEON_ALLOWED_HOST`: exact Neon hostname allowlist. Include both pooled and
  direct hostnames, comma-separated without spaces if they differ.
- `MIRACLESHINE_ENV=production`
- `JWT_SECRET`, `CORS_ORIGIN`, and the required SMTP settings.

`DIRECT_DATABASE_URL` is migration-only. Supply it when running explicit
production migration commands; normal backend runtime does not require it.
Each hostname in `NEON_ALLOWED_HOST` must be a valid Neon endpoint and must
exactly match the hostname in the URL being checked.

Do not put provider credentials or real URLs in tracked files.

### Render backend

Use the repository root as the Render Docker build context and
`backend/Dockerfile` as the Dockerfile path. Configure a Web Service with:

- `MIRACLESHINE_ENV=production`
- `DATABASE_URL` as the pooled Neon URL
- `NEON_ALLOWED_HOST` with the exact pooled and direct Neon hostnames
- `JWT_SECRET` as a long random server-only value
- `CORS_ORIGIN` as the exact Cloudflare frontend origin or comma-separated origins
- `PORT` if supplied or managed by Render
- External `SMTP_*` and `ADMIN_NOTIFICATION_EMAIL` values

Do not configure `DIRECT_DATABASE_URL` as a mandatory runtime variable. It is
needed only for explicit migration commands.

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
unless it is valid and targets `miracleshine_production` with SSL and a host
listed in `NEON_ALLOWED_HOST`. If pooled and direct URLs use different Neon
hostnames, allowlist both exact hosts. These commands use `migrate status` and
`migrate deploy`; they do not reset or seed production. The direct URL may be
provided temporarily in the PowerShell session running the commands rather
than stored in Render's runtime configuration.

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

## Local production-mode testing

This walkthrough runs the compiled backend and production-built frontend
against the existing local PostgreSQL database `miracleshine_production`. It
does not deploy the application. Do not continue if either production database
URL points to Neon or another remote host; the database commands below must
target `localhost` only.

The project has no root `package.json`. Run backend commands from `backend`,
frontend commands from `frontend`, and root checks from the repository root.

### Phase 1: Verify the project and working tree

**Directory:** project root

```powershell
git branch --show-current
git status --short
```

The branch command should print `production`; status should be empty for a
clean working tree. Review any listed changes and preserve your work. These are
read-only Git commands.

### Phase 2: Check local tools and PostgreSQL

**Directory:** any PowerShell directory

```powershell
node --version
npm --version
Get-Service | Where-Object { $_.Name -like 'postgres*' } | Select-Object Name, Status
psql --version
```

Use a Node version supported by the frontend (`22.18+` or `24.12+`). The
PostgreSQL service should show `Running`, and `psql --version` should report
the installed client. If the service is stopped, start the local PostgreSQL
service using Windows Services or your normal local procedure. Do not use
Neon or another remote database for this walkthrough.

### Phase 3: Confirm production URLs target only localhost

The following checks print only host, port, database name, and API host/port;
they do not print URL credentials.

**Directory:** project root

```powershell
node --env-file=.env.production -e "const u=new URL(process.env.DATABASE_URL); const api=new URL(process.env.VITE_API_BASE_URL); const result={databaseHost:u.hostname,databasePort:u.port||'5432',database:decodeURIComponent(u.pathname.slice(1)),frontendApiHost:api.hostname,frontendApiPort:api.port||'80'}; console.log(result); if(result.databaseHost!=='localhost'||result.databasePort!=='5432'||result.database!=='miracleshine_production'||api.hostname!=='localhost'||api.port!=='3000') process.exit(1)"
```

Expected: database host `localhost`, port `5432`, database
`miracleshine_production`, and frontend API host/port `localhost:3000`. Stop
if any target differs.

**Directory:** `backend`

```powershell
node --env-file=.env.production -e "const u=new URL(process.env.DATABASE_URL); const result={host:u.hostname,port:u.port||'5432',database:decodeURIComponent(u.pathname.slice(1))}; console.log(result); if(result.host!=='localhost'||result.port!=='5432'||result.database!=='miracleshine_production') process.exit(1)"
```

Expected: `localhost`, `5432`, and `miracleshine_production`.

Verify that this local database exists:

**Directory:** project root

```powershell
$dbUser = (node --env-file=.env.production -p "new URL(process.env.DATABASE_URL).username").Trim()
psql -h localhost -p 5432 -U $dbUser -d postgres -W -v ON_ERROR_STOP=1 -c "SELECT datname FROM pg_database WHERE datname = 'miracleshine_production';"
Remove-Variable dbUser
```

Enter the local PostgreSQL password only at the prompt. Success returns one
row named `miracleshine_production`; no row means the database is absent. This
is a read-only query. Do not use Prisma reset or `db push` to create it.

### Phase 4: Validate local production variables

**Directory:** `backend`

```powershell
node --env-file=.env.production -e "const u=new URL(process.env.DATABASE_URL); const result={environment:'production (selected by named scripts)',host:u.hostname,port:u.port||'5432',database:decodeURIComponent(u.pathname.slice(1)),jwtConfigured:Boolean(process.env.JWT_SECRET),corsOriginsConfigured:Boolean(process.env.CORS_ORIGIN?.trim())}; console.log(result); if(result.host!=='localhost'||result.port!=='5432'||result.database!=='miracleshine_production'||!result.jwtConfigured||!result.corsOriginsConfigured) process.exit(1)"
```

Expected: the local production database target and `true` for the JWT and CORS
checks; no secret values are printed. The named backend and Prisma commands set
`MIRACLESHINE_ENV=production`.

The current local `backend/.env.production` does not define
`DIRECT_DATABASE_URL` or administrator bootstrap values. The migration steps
below set a temporary direct URL in the current PowerShell process from the
verified local `DATABASE_URL`; administrator details are entered separately.
Do not overwrite either production environment file.

### Phase 5: Install dependencies if needed

Skip these commands if dependencies are already installed and current.
`npm ci` replaces the relevant `node_modules` directory using the lockfile.

**Directory:** `backend`

```powershell
npm ci
```

Success generally ends with `added ... packages`.

**Directory:** `frontend`

```powershell
npm ci
```

Success generally ends with `added ... packages`.

### Phase 6: Generate Prisma Client if needed

**Directory:** `backend`

```powershell
node --env-file=.env.production scripts/run-environment.mjs production ./node_modules/prisma/build/index.js generate
```

Success reports that Prisma Client was generated. Prisma validates the
production URL, but generation does not connect to or modify the database. Do
not substitute `prisma db push`.

### Phase 7: Build the backend and frontend

**Directory:** `backend`

```powershell
npm run build
```

The existing `build` script runs `nest build` and writes compiled output to
`backend/dist`; there is no separate Nest production build script.

**Directory:** `frontend`

```powershell
npm run build:production
```

This existing script type-checks and builds Vite in production mode, loading
the root `.env.production`. Success reports assets under `frontend/dist`.
`VITE_API_BASE_URL` is embedded at build time and must point to
`http://localhost:3000` for this walkthrough. Never put database, SMTP, JWT,
or administrator secrets in a `VITE_` variable.

### Phase 8: Check and apply local production migrations

Migration status reads the selected database. Migration deploy changes its
schema by applying pending committed migrations. These commands must use the
local `miracleshine_production` URL verified in Phase 3.

Set and verify a temporary direct URL in the same PowerShell terminal that
will run both migration commands:

**Directory:** `backend`

```powershell
$env:DIRECT_DATABASE_URL = (node --env-file=.env.production -p "process.env.DATABASE_URL").Trim()
node -e "const u=new URL(process.env.DIRECT_DATABASE_URL); const target={host:u.hostname,port:u.port||'5432',database:decodeURIComponent(u.pathname.slice(1))}; console.log(target); if(target.host!=='localhost'||target.port!=='5432'||target.database!=='miracleshine_production') process.exit(1)"
```

Expected: `localhost`, `5432`, and `miracleshine_production`. This keeps the
already-configured local URL in process memory; it does not print the URL or
edit an environment file.

Check migration state:

**Directory:** `backend`, same PowerShell terminal

```powershell
npm run db:migrations:status:production
```

This connects to the local database and reads migration status. Review the
result; an up-to-date database commonly reports that the schema is current.

Apply pending migrations only if needed:

**Directory:** `backend`, same PowerShell terminal

```powershell
npm run db:migrations:deploy:production
```

This modifies the local production schema. It uses `DIRECT_DATABASE_URL`,
sets `MIRACLESHINE_ENV=production`, and is protected by Prisma's exact
database-name and approved-host checks. Success commonly reports no pending
migrations or lists the migrations applied.

Never run `prisma migrate reset`, `prisma db push`, development/demo seed
commands, or production migrations while either URL points to Neon or another
remote host. Clear the temporary URL when done:

**Directory:** `backend`

```powershell
Remove-Item Env:DIRECT_DATABASE_URL
```

This normally produces no output and removes only the variable from that
PowerShell process.

### Phase 9: Create the initial production administrator, if needed

Do this only after migrations and only if the local production database does
not already have an administrator. The production-only bootstrap command
connects to the local database and creates an administrator; it does not run
automatically and refuses to create another administrator if one exists.

Enter administrator details in the PowerShell terminal that will run the
command. The password prompt is hidden.

**Directory:** `backend`

```powershell
$env:ADMIN_FIRST_NAME = Read-Host "Administrator first name"
$env:ADMIN_LAST_NAME = Read-Host "Administrator last name"
$env:ADMIN_EMAIL = Read-Host "Administrator email"
$securePassword = Read-Host "Administrator password (12-128 characters)" -AsSecureString
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $securePassword).Password
npm run admin:bootstrap:production
```

The command loads `backend/.env.production`, requires the production marker,
checks the database target, validates the administrator fields, hashes the
password, and uses the existing first-administrator lock. Success reports
that the initial administrator was created. Clear temporary values afterward:

**Directory:** `backend`

```powershell
Remove-Item Env:ADMIN_FIRST_NAME, Env:ADMIN_LAST_NAME, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
Remove-Variable securePassword
```

These cleanup commands normally produce no output.

### Phase 10: Initialize default services, if needed

After migrations are applied, initialize the default production service
catalog if needed. This dedicated command loads `backend/.env.production`,
requires `MIRACLESHINE_ENV=production`, and applies the production database
safety guard. It creates only missing default services; existing services are
left unchanged. It does not create customers, quotes, messages, reviews, or
other demonstration data, and it does not run automatically.

Immediately before running the bootstrap, verify that the production
environment file still points to the local database. This prints no URL
credentials.

**Directory:** `backend`

```powershell
node --env-file=.env.production -e "const u=new URL(process.env.DATABASE_URL); const result={host:u.hostname,port:u.port||'5432',database:decodeURIComponent(u.pathname.slice(1))}; console.log(result); if(result.host!=='localhost'||result.port!=='5432'||result.database!=='miracleshine_production') process.exit(1)"
```

Expected: `localhost`, `5432`, and `miracleshine_production`. Stop if any
target differs.

Run the bootstrap:

**Directory:** `backend`

```powershell
npm run admin:bootstrap:services:production
```

Success reports how many default services were added. Running it again is
safe: the database's unique service-name constraint and duplicate-skipping
insert prevent duplicates, and existing descriptions, prices, categories,
durations, and active states are not overwritten. The command modifies the
local production database only when default services are missing.

Do not use the administrator-only
`POST /api/v1/admin/services/reset-defaults` endpoint for this initial setup:
that separate action intentionally restores default values and can overwrite
administrator edits.

### Phase 11: Start the compiled backend

Open a dedicated PowerShell terminal.

**Directory:** `backend`

```powershell
npm run start:production
```

This existing script loads `backend/.env.production`, sets the production
marker, starts `dist/src/main.js`, and connects to the configured database. It
does not migrate, reset, or seed. Keep it running; stop it with **Ctrl+C**.

### Phase 12: Serve the built frontend and test it

Open a second PowerShell terminal and keep the backend running.

**Directory:** `frontend`

```powershell
npm run preview:production
```

This existing script serves the production build, usually at
`http://localhost:4173`; it does not rebuild. In a browser, open that address.
Test public pages and administrator login. Since production seeding is
disabled, register a local test customer before testing customer login;
registration creates a row in the local production database. Refresh nested
customer/admin routes and confirm API requests succeed without CORS errors.
Stop the preview with **Ctrl+C**.

The local backend configuration must include `http://localhost:4173` in
`CORS_ORIGIN` for this preview origin.

### Phase 13: Check the backend health endpoint

**Directory:** any PowerShell directory, while the backend is running

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/v1"
```

Expected response has `status` equal to `ok`. The handler is lightweight, but
backend startup connects Prisma to the local production database.

### Phase 14: Stop local testing

Press **Ctrl+C** in each foreground backend/frontend terminal. This stops the
application processes, not PostgreSQL, and does not delete database data.

### Local production troubleshooting

- **PostgreSQL connection failure:** confirm the local service is running,
  Phase 3 reports `localhost:5432` and `miracleshine_production`, and the
  database exists. If `psql` is unavailable, use the PostgreSQL CLI tools or
  your local database administration tool.
- **Database guard error:** require the exact database name and local host;
  for migrations, confirm `DIRECT_DATABASE_URL` is the same local target.
- **Missing variables:** backend needs `DATABASE_URL`, `JWT_SECRET`, and
  `CORS_ORIGIN`; migrations need `DIRECT_DATABASE_URL`; bootstrap needs all
  `ADMIN_*` values; frontend build needs root `.env.production` and
  `VITE_API_BASE_URL`.
- **Prisma generation failure:** run from `backend`, install dependencies if
  needed, and confirm the local production URL is configured.
- **Backend build failure:** run `npm ci` and `npm run build` in `backend`;
  resolve compiler errors before starting.
- **Frontend API failure:** confirm root `.env.production` has
  `VITE_API_BASE_URL=http://localhost:3000`, rebuild, and confirm the backend
  is running.
- **CORS failure:** confirm `backend/.env.production` includes
  `http://localhost:4173` and restart the backend after changes.
- **Port conflict:** defaults are backend `3000` and preview `4173`; keep the
  API URL and CORS origins consistent if using different ports.
- **Missing administrator/services:** use only the production bootstrap
  command against the verified local database. If default services are absent,
  use the admin-only endpoint; it upserts and may overwrite default fields.
  Do not use development or demonstration seeds.
