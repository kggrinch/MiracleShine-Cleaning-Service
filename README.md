# MiracleShine-Cleaning-Service


## MiracleShine Cleaning Platform


## Description


## Technologies


## Architecture


## Getting Started

For provider configuration and production hosting instructions, see the
[production deployment section](./docs/ENVIRONMENTS.md#production-deployment).

### Development environment

See the [environment guide](./docs/ENVIRONMENTS.md) for direct and Docker
Compose development instructions, including Docker prerequisites, monitoring,
stopping, rebuilding, and troubleshooting. To start the development Compose
stack from the repository root:

```bash
docker compose --env-file .env.development up --build
```

### Demonstration environment

See the [environment guide](./docs/ENVIRONMENTS.md) for startup, migration,
and seed commands. The demonstration environment uses the existing
`miracleshine_demonstration` database; Docker Compose does not create a
PostgreSQL database.

Start the backend and frontend directly in separate terminals:

```bash
cd backend
npm run start:demonstration
```

```bash
cd frontend
npm run dev:demonstration
```

Start with Docker Compose from the repository root:

```bash
docker compose --env-file .env.demonstration up --build
```

The explicit `--env-file` is required. Compose and the named backend/Prisma
commands validate that the selected database URL matches the intended
environment. Compose does not apply migrations automatically; use the explicit
migration commands in the environment guide.

The frontend is available at <http://localhost:5173>, the API at
<http://localhost:3000>, and Mailpit at <http://localhost:8025>. Compose routes
email through Mailpit; set a notification recipient in the ignored
demonstration environment file to inspect captured messages. No seed or
database-reset command is part of startup. The existing seed script replaces
application records and must not be run against the demonstration database
without an explicitly approved data plan.

## Features


## Roadmap


Copyright (c) 2026 MiracleShine Cleaning Service. All rights reserved.  This source code is proprietary and confidential. Unauthorized copying, modification, distribution, or use is prohibited.
