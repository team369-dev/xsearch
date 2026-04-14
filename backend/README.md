# Backend API

## Requirements

- Node.js 18+
- PostgreSQL (see `.env`)

## Install

```bash
cd backend
npm install
```

## Run

```bash
npm run start
```

API will listen on `PORT` (default 3000).

### Database migrations

Migrations are applied automatically at runtime from `src/db/migrations`.
The API applies them on first request (e.g. `GET /health`), and the worker
applies them on startup.

## Worker

Worker runs separately from API and UI, in background.

```bash
cd backend
npm run worker
```

### Worker settings

- `WORKER_POLL_INTERVAL_MS` (default 5000)
- `WORKER_BATCH_INSERT_SIZE` (default 1000)
- `WORKER_DETECT_BATCH_SIZE` (default 50)
- `WORKER_REQUEST_TIMEOUT_MS` (default 12000)
- `WORKER_MAX_HTML_BYTES` (default 524288)
- `WORKER_USER_AGENT` (default `CMSDetectorBot/1.0`)
- `WORKER_MAX_ATTEMPTS` (default 3)
- `WORKER_STATUS_CHECK_INTERVAL` (default 100)

## Endpoints

- `POST /api/tasks/start`
- `POST /api/tasks/pause`
- `POST /api/tasks/resume`
- `POST /api/tasks/stop`
- `GET /api/tasks/status`

- `GET /api/stats/summary`
- `GET /api/stats/cms`
- `GET /api/stats/lang`
- `GET /api/stats/forum`
- `GET /api/stats/http-status`

- `GET /api/domains` (filters: `cms`, `http_status`, `lang`, `is_forum`; paging: `page`, `page_size`; sorting: `sort_by`, `sort_order`)
- `GET /api/domains/export` (same filters)

- `GET /api/logs` (query: `task_id`, `page`, `page_size`)
