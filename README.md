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

Seed the local database manually when you want the demo records:

```bash
docker compose exec backend npx prisma db seed
```

This command is for local development only. The seed script replaces application records, so running it again resets that data; never run it against demonstration or production data. To stop the development environment, run `docker compose down`. To also remove the local database and dependency volumes, run `docker compose down --volumes`.

Compose provides development-only database credentials and a development JWT secret by default. Override them through a root `.env` file if needed; do not reuse these defaults outside local development.

## Features


## Roadmap


Copyright (c) 2026 MiracleShine Cleaning Service. All rights reserved.  This source code is proprietary and confidential. Unauthorized copying, modification, distribution, or use is prohibited.
