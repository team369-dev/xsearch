# CMS Detection UI

Minimal UI on Vuetify for the CMS detection panel.

## Requirements

- Node.js 18+
- Backend API running on `http://localhost:3000`

## Install

```bash
cd frontend
npm install
```

## Run

```bash
npm run dev
```

## Configuration

You can change API base URL via env variable:

```bash
VITE_API_BASE_URL=http://localhost:3000
```

## Pages

- Dashboard: task controls + summary stats
- Domains: server-side table + filters + CSV export
- Logs: server logs with polling
