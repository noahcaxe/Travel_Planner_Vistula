# Travel Project API

Backend REST API built with **FastAPI**, **PostgreSQL**, **SQLAlchemy Async ORM**, **JWT Authentication**, and **Docker**.

The application allows users to create and manage travel projects with saved places.

---

# Features

## Authentication
- User registration
- JWT login authentication
- Access & refresh tokens
- Logout with token revoke support

## Projects
- Create travel project
- Get all user projects
- Get project by ID
- Update project
- Delete project

## Places
- Add place to project
- Get all project places
- Update place
- Delete place
- Maximum 10 places per project

---

# Tech Stack

- Python 3.12
- FastAPI
- PostgreSQL
- SQLAlchemy Async ORM
- Alembic
- Docker & Docker Compose
- JWT Authentication
- Pydantic

---

# Project Structure

```bash
backend/
├── app/
│   ├── core/          # config, security, dependencies
│   ├── model/         # SQLAlchemy models
│   ├── repository/    # database queries layer
│   ├── service/       # business logic layer
│   ├── router/        # API endpoints
│   ├── schemas/       # Pydantic schemas
│   └── db/            # database setup & session
├── migrations/        # Alembic migrations
├── Dockerfile
└── requirements.txt

frontend/              # React + Vite, served by nginx (proxies /api to backend)
caddy/Caddyfile        # entry point, the only service with a published port
deploy/
├── deploy.sh          # first deploy
└── update.sh          # DB backup + pull + rebuild + restart
backups/               # database dumps (not in git)
docker-compose.yml
```

---

# Environment Variables

Create `.env` file:

```env
APP_NAME=Travel Project API

DATABASE_URL=postgresql+asyncpg://user:password@db:5432/db_name

POSTGRES_USER=user
POSTGRES_PASSWORD=password
POSTGRES_DB=db_name
POSTGRES_HOST=db
POSTGRES_PORT=5432

JWT_SECRET=super_secret_key
JWT_ALGORITHM=HS256

ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7

# Host port the site is published on (default 8080)
HTTP_PORT=8080
```

---

# Run Project

Build and start containers:

```bash
docker compose up --build -d
```

The site opens on `http://localhost:8080` (or the `HTTP_PORT` from `.env`).

Only Caddy publishes a port. The backend and the database are reachable
only inside the Docker network, so they never clash with other projects
on the same host.

```
browser → caddy :8080 → frontend (nginx) → /api/* → app :8000 → db :5432
```

---

# Deployment

Live demo: **http://travel-planner.nazarsupertest.win:8080**

The server also hosts another project that owns ports 80/443, so this one
runs on its own port over plain HTTP.

## First deploy

```bash
git clone git@github-travel:noahcaxe/Travel_Planner_Vistula.git ~/travel
cd ~/travel
./deploy/deploy.sh   # creates .env from env_example on the first run, fill it in and run again
```

Open the port (TCP 8080) in the Oracle Cloud Security List.

## Update

```bash
./deploy/update.sh
```

The script:

1. dumps the database to `backups/db_<date>.sql.gz` (keeps the latest 14)
2. runs `git pull`
3. builds the new images (the old version keeps running if the build fails)
4. runs `docker compose down` and `docker compose up -d`

Run the scripts **without** `sudo`: they add it to docker commands themselves,
and `git pull` has to run as the user who owns the SSH key.

## Restore a backup

```bash
gunzip -c backups/db_<date>.sql.gz | sudo docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

---

# Database Setup (IMPORTANT)

## Enter Backend Container

```bash
docker exec -it travel_app sh
```

---

## Create Initial Migration

```bash
alembic revision --autogenerate -m "init_tables"
```

---

## Apply Migration

```bash
alembic upgrade head
```

---

# Alembic Commands

## Create New Migration

```bash
alembic revision --autogenerate -m "message"
```

Example:

```bash
alembic revision --autogenerate -m "add_places_table"
```

---

## Apply Migrations

```bash
alembic upgrade head
```

---

## Rollback Last Migration

```bash
alembic downgrade -1
```

---

## Show Current Revision

```bash
alembic current
```

---

# API Documentation

The backend port is not published, so Swagger is not available from outside.
To open it locally, temporarily add `ports: ["8000:8000"]` to the `app`
service in `docker-compose.yml`, then:

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

---

# Main Endpoints

## Authentication

| Method | Endpoint |
|---|---|
| POST | `/auth/register` |
| POST | `/auth/login` |
| POST | `/auth/refresh` |
| POST | `/auth/logout` |

---

## Projects

| Method | Endpoint |
|---|---|
| POST | `/projects` |
| GET | `/projects` |
| GET | `/projects/{project_id}` |
| PATCH | `/projects/{project_id}` |
| DELETE | `/projects/{project_id}` |

---

## Places

| Method | Endpoint |
|---|---|
| POST | `/projects/{project_id}/places` |
| GET | `/projects/{project_id}/places` |
| PATCH | `/projects/{project_id}/places/{place_id}` |
| DELETE | `/projects/{project_id}/places/{place_id}` |

---

# Notes

- Maximum 10 places per project
- Users can access only their own projects
- Logs are stored in `logs/`
- Database dumps are stored in `backups/`
- All database schema changes should go through Alembic migrations

---

# Author

**Nazar Koldun**
