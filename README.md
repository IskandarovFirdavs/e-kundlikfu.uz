# e-kundlikfu.uz (frontend)

The web app of E-Kundalik: students send a daily practice report (photo + text + location),
teachers and heads of department sign and approve the final report, and the administrator
manages users, the university structure and practice days.

React 19 + Vite 7 + styled-components + react-router + react-leaflet.

## Start

```bash
npm install
npm run dev        # http://localhost:3000
```

On localhost the Vite dev server sends `/users`, `/university`, `/practice` and `/media`
to `https://api.e-kundalikfu.uz` (see `vite.config.js`), so no setup is needed.

To use a local backend, create `.env.local`:

```
VITE_API_BASE_URL=http://localhost:8000
```

## Scripts

| Command           | What it does                         |
| ----------------- | ------------------------------------ |
| `npm run dev`     | development server on port 3000      |
| `npm run build`   | production build in `dist/`          |
| `npm run preview` | serves `dist/` to check the build    |
| `npm run lint`    | ESLint                               |
| `npm test`        | unit tests (Vitest)                  |

## Settings

| Variable            | Default                                                | Meaning             |
| ------------------- | ------------------------------------------------------ | ------------------- |
| `VITE_API_BASE_URL` | `https://api.e-kundalikfu.uz` (empty on localhost)      | backend address     |

Other fixed settings are in `src/config.js` (time zone `Asia/Tashkent`, photo limit 10 MB,
500 m radius for daily reports, PDF status check every 4 s).

## Deploy

`npm run build`, then serve `dist/` as a single page app: every unknown path must return
`index.html` (`vercel.json` already does this on Vercel).

Requirements:

- HTTPS. The browser gives the location (needed for daily reports) only on HTTPS.
- The site address must be in the backend `CORS_ALLOWED_ORIGINS`.

## How it works

- **Login and tokens.** The access token is kept only in memory, the refresh token in
  `localStorage`. On a 401 the app refreshes once and repeats the request. Only one refresh
  runs at a time, also across tabs (Web Locks + BroadcastChannel). Logging out in one tab
  logs out all tabs.
- **Times** are Tashkent time (+05:00), whatever the phone's time zone is.
- **Locations** are sent as `SRID=4326;POINT (longitude latitude)`.
- **Photos** are made smaller in the browser (JPEG, max 1920 px) before upload.
- **File links** (photos, PDFs, QR images) expire after 1 hour. The app loads the object
  again for a fresh link; links are never stored.
- **Final reports**: student creates → teacher signs → head of department approves (or
  rejects; then the student creates it again). While the PDF is being generated the page
  checks the status every 4 seconds.
- **QR check**: `/verify?token=...` is a public page. The signature is a system confirmation,
  not an E-IMZO (ERI) signature.

## Pages

| Path                                 | Who                         |
| ------------------------------------ | --------------------------- |
| `/`                                  | login                       |
| `/verify?token=`                     | anyone (QR check)           |
| `/student/dashboard`                 | student                     |
| `/student/practise/create/:dayId`    | student (send daily report) |
| `/student/final-report`              | student                     |
| `/student/practise/:dayId`           | student, staff              |
| `/final-reports`, `/final-reports/:id` | staff (and student: detail) |
| `/students`, `/student/:id`          | staff                       |
| `/faculties` … `/group/:id`          | by role                     |
| `/admin/dashboard`                   | admin                       |

## Notes for the backend

- The QR code in the PDF points to the backend `PUBLIC_BASE_URL`. To open the frontend
  `/verify` page instead, the backend must build the QR link with the frontend address.
- The 500 m distance check is done only in the browser; the backend does not check it.
