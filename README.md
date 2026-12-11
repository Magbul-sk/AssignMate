# AssignMate

**Your Academic Support Partner.**

AssignMate is a full-stack web application where students request academic guidance and support: tutoring, research guidance, proofreading, referencing help and more. A student fills in a five-step form, uploads their assignment brief, sees an instant estimated price and submits. The request is saved in SQLite, the administrator gets an email notification, the student gets a confirmation email, and the administrator follows up on WhatsApp or by email.

> AssignMate provides academic guidance and support. Students remain responsible for their own assessed academic work. No online payment is taken.

**New here?** Follow the step-by-step guide in [RUNNING.md](RUNNING.md) to start the backend and frontend locally.

---

## Table of contents

1. [Technology stack](#1-technology-stack)
2. [Features](#2-features)
3. [Architecture overview](#3-architecture-overview)
4. [Folder structure](#4-folder-structure)
5. [Prerequisites](#5-prerequisites)
6. [Frontend installation](#6-frontend-installation)
7. [Backend installation (Poetry)](#7-backend-installation-poetry)
8. [SQLite configuration](#8-sqlite-configuration)
9. [Gmail SMTP setup](#9-gmail-smtp-setup)
10. [Creating a Gmail App Password](#10-creating-a-gmail-app-password)
11. [Environment variables](#11-environment-variables)
12. [Running the frontend](#12-running-the-frontend)
13. [Running the backend](#13-running-the-backend)
14. [Running both together](#14-running-both-together)
15. [API reference](#15-api-reference)
16. [File uploads](#16-file-uploads)
17. [Administrator tools](#17-administrator-tools)
18. [Testing](#18-testing)
19. [Troubleshooting](#19-troubleshooting)
20. [Production deployment](#20-production-deployment)
21. [Security and privacy](#21-security-and-privacy)

---

## 1. Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, TypeScript, Tailwind CSS 4, shadcn/ui (Radix primitives), Motion for React, Anime.js 5, Lucide React |
| Backend | Python 3.12, FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2, Alembic |
| Database | SQLite locally, Postgres (e.g. Neon) in production, via SQLAlchemy ORM and Alembic migrations |
| Email | Gmail SMTP via Python `smtplib` (STARTTLS), Jinja2 HTML templates |
| Tooling | Poetry (Python deps and virtualenv), npm, pytest, Vitest |

There is no Next.js, no Node.js backend, no Nodemailer, and no Supabase or Firebase. The frontend talks to FastAPI over REST.

## 2. Features

**Website**
- Single-page design in the style of the Illdy one-page theme: Poppins headings and Lato text, white sections with yellow, coral and plum accents, and dark slate/charcoal sections. A full-screen video hero (`frontend/public/media/assignmate-bg.mp4` under a dark wash; it pauses when the tab is hidden and falls back to a still poster for reduced motion or data-saver mode), a step-by-step "How It Works" with animated progress bars, a services grid, a yellow counter strip, the request form on a dark band, and the founder photo footer. Responsive from phones to wide screens (the full menu shows from 1024px; a menu button below that).
- **Live "Students helped" counter**: `GET /api/stats` counts, straight from the saved requests, how many different students (by email address) have submitted a request, and how many requests there are. The website reads it on load, every minute, and right after a student submits. Spam caught by the hidden trap is never saved, so it is never counted.
- Sticky glass navigation with active-section highlighting, smooth scrolling and an animated mobile menu.
- Sections: Hero, How It Works, Support we offer, Request form, Contact, and a **photo footer**: the founder's portrait fills the footer, with the founder details (name, year established, email, LinkedIn and GitHub) on the right-hand side of the image.
- **Pricing is not explained to students.** They only see the estimated price, always labelled **negotiable**. The formula (weightage + fixed 25) is internal: it lives in the backend and appears only in the admin email.
- Respects `prefers-reduced-motion` everywhere (Motion `reducedMotion="user"`, Anime.js and canvas animations disabled, CSS animations neutralised).
- Responsive from 320 px phones upwards.

**Five-step request wizard**
1. Personal details: name, email, searchable country code, WhatsApp number.
2. Assignment details: subject, optional title, weightage (1–100) with a **live estimated price** (shown as negotiable), submission date and time, individual/group project.
3. Support requirements: multi-select support cards, description (with character counter), optional notes.
4. Documents (optional): drag-and-drop or browse, PDF/DOC/DOCX only, size and count limits, duplicate detection, file removal.
5. Review and submit: full summary with **Edit** buttons per section, the estimated price (negotiable), mandatory declaration, real **upload progress**, duplicate-submission protection, and server error mapping back onto the right step and field.

Other details:
- An animated progress bar plus a step list in the sidebar (visited steps are clickable).
- Slide and blur transitions between steps, a "shake" and auto-focus on the first invalid field, and friendly animated error messages.
- The form draft is kept in `sessionStorage`, so a page refresh doesn't lose work. Files and the declaration are never stored.
- An animated success screen: an SVG check is drawn, particles burst out, and the reference number appears with a copy button. The screen states honestly whether the confirmation email was sent.

**Backend**
- Multipart REST endpoint with full Pydantic validation and input sanitisation.
- The price is **always recalculated on the server**. Any client-sent price is ignored.
- Every request is saved to SQLite **before** any email is attempted, so an email failure can never lose a request.
- Admin and student emails are sent independently and their status is tracked (`sent`, `partial`, `failed`, `not_configured`). Failed emails can be retried later with a CLI command or a token-protected endpoint.
- File validation checks extension, MIME type and magic bytes (and inspects DOCX zip structure). Files are stored with random names outside any public folder.
- Per-IP rate limiting, a honeypot field and a minimum fill time for spam protection, a body-size limit, strict CORS, security headers, safe error messages and logs that mask email addresses.

## 3. Architecture overview

```
┌──────────────────────────┐         REST / JSON + multipart          ┌─────────────────────────────┐
│  React + Vite SPA        │  ───────────────────────────────────▶   │  FastAPI (app/main.py)       │
│  (localhost:5173)        │   GET  /api/config                      │   ├─ middleware: CORS,       │
│                          │   POST /api/requests  (multipart)       │   │  security headers,       │
│  ConfigContext ──────────┤   GET  /api/requests/{reference}        │   │  body-size limit         │
│  useMultiStepForm hook   │                                          │   ├─ routes → services       │
│  services/api.ts (XHR    │  ◀───────────────────────────────────   │   │  request_service          │
│  upload progress)        │      201 { reference, price, email… }   │   │  file_service             │
└──────────────────────────┘                                          │   │  email_service ──▶ Gmail │
                                                                      │   └─ SQLAlchemy ──▶ SQLite   │
                                                                      └─────────────────────────────┘
```

Request lifecycle (`POST /api/requests`):

1. Rate-limit check → multipart parsing → Pydantic validation → spam checks.
2. Files validated (count, size, extension, MIME, magic bytes).
3. A unique reference is generated (`AM-YYYYMMDD-XXXXXX`) and files are written to `uploads/<reference>/`.
4. The row is committed to SQLite with the server-calculated price.
5. The admin notification and the student confirmation are attempted independently, and the email status is recorded.
6. The response tells the frontend exactly what happened, including whether emails were delivered.

## 4. Folder structure

```
AssignMate/
├── README.md
├── .gitignore
├── backend/
│   ├── pyproject.toml / poetry.lock / poetry.toml
│   ├── .env.example
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/0001_create_assignment_requests.py
│   ├── app/
│   │   ├── main.py                     # app factory, middleware, lifespan
│   │   ├── cli.py                      # admin CLI (list / show / retry-emails / test-email)
│   │   ├── api/
│   │   │   ├── router.py
│   │   │   └── routes/ health.py, requests.py, admin.py
│   │   ├── core/
│   │   │   ├── config.py               # pydantic-settings configuration
│   │   │   ├── security.py             # rate limiter, spam checks, admin auth, sanitisation
│   │   │   ├── exceptions.py           # AppError + centralised handlers
│   │   │   ├── middleware.py           # security headers, body size limit
│   │   │   ├── dependencies.py
│   │   │   └── logging.py
│   │   ├── database/database.py        # engine, sessions, migrations
│   │   ├── models/assignment_request.py
│   │   ├── schemas/assignment_request.py
│   │   ├── services/ email_service.py, file_service.py, request_service.py
│   │   ├── templates/emails/           # HTML + plain-text email templates
│   │   └── utils/ pricing.py, reference_generator.py
│   └── tests/ conftest.py, test_health.py, test_requests.py, test_pricing.py, test_validation.py
└── frontend/
    ├── package.json, vite.config.ts, tsconfig*.json, components.json
    ├── .env.example
    ├── index.html, public/favicon.svg
    └── src/
        ├── main.tsx, App.tsx, index.css
        ├── components/
        │   ├── ui/          # shadcn/ui primitives: button, input, textarea, label, checkbox, popover, command
        │   ├── common/      # Button, AnimatedNumber, SectionHeading, LoadingSpinner,
        │   │                #   Logo, AnimatedNumber, SpotlightCard
        │   ├── layout/      # Navbar, Footer
        │   ├── sections/    # HeroSection, HowItWorks, ServicesSection, RequestSection, ContactSection
        │   └── form/        # MultiStepForm, FormProgress, *Step components, SuccessScreen, FormField,
        │                    #   SelectionCard, CountryCodeSelect, PriceEstimate
        ├── context/ConfigContext.tsx
        ├── data/ content.ts, countries.ts
        ├── hooks/useMultiStepForm.ts
        ├── services/ api.ts, requestService.ts
        ├── types/assignment.ts
        └── utils/ pricing.ts, validation.ts (+ *.test.ts)
```

## 5. Prerequisites

| Tool | Version | Check |
| --- | --- | --- |
| Node.js | 20.x or newer (tested on 20.16) | `node --version` |
| npm | 10+ | `npm --version` |
| Python | 3.11 or newer (tested on 3.12) | `python --version` |
| Poetry | 2.x | `poetry --version` |

Install Poetry if needed: <https://python-poetry.org/docs/#installation> (for example `pipx install poetry`).

## 6. Frontend installation

```bash
cd frontend
npm install                   # no .env file needed for the frontend
```

## 7. Backend installation (Poetry)

```bash
cd backend
poetry config virtualenvs.in-project true --local   # optional: keep the venv in backend/.venv
poetry install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
poetry run alembic upgrade head   # create / update the database tables (run again after pulling new migrations)
```

Then edit `backend/.env` (see [Environment variables](#11-environment-variables)).

## 8. SQLite configuration

- Default: `DATABASE_URL=sqlite:///./assignmate.db`. Relative paths are resolved against the `backend/` folder, so the database is always `backend/assignmate.db`, whichever directory you start the server from.
- The app does **not** change the database schema on start-up (on a serverless host every new instance would try at once). Run the migrations yourself after installing and whenever a new migration is added:

  ```bash
  cd backend
  poetry run alembic upgrade head                                  # apply migrations
  poetry run alembic revision --autogenerate -m "describe change"  # after editing models
  ```
- The database file lives outside any served directory and is never exposed by the API. Back it up by copying `assignmate.db` while the server is stopped (or use `sqlite3 assignmate.db ".backup backup.db"`).

## 9. Gmail SMTP setup

AssignMate sends email from a Gmail account using SMTP with STARTTLS:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=the-sending-account@gmail.com
SMTP_PASSWORD=<16-character Gmail App Password>
AUTHOR_EMAIL=where-new-request-alerts-go@example.com
```

- `SMTP_USER` is the Gmail address that **sends** the emails.
- `AUTHOR_EMAIL` is the inbox that **receives** new-request notifications. It can be the same address.
- Admin notifications set `Reply-To` to the student's email, so you can reply directly.
- If any of `SMTP_USER`, `SMTP_PASSWORD` or `AUTHOR_EMAIL` is empty, requests are still saved and the email status is recorded as `not_configured`. Nothing is falsely reported as sent.

After configuring, check delivery with:

```bash
cd backend
poetry run python -m app.cli test-email
```

## 10. Creating a Gmail App Password

Gmail does **not** accept your normal password over SMTP. Use an App Password:

1. Turn on **2-Step Verification** for the sending Google account: <https://myaccount.google.com/security>.
2. Open **App passwords**: <https://myaccount.google.com/apppasswords>.
3. Enter a name such as `AssignMate` and click **Create**.
4. Copy the 16-character password into `SMTP_PASSWORD` in `backend/.env`. Spaces are removed automatically.
5. Restart the backend.

If you change your Google password, App Passwords are revoked and you must create a new one. Google Workspace accounts may need an administrator to allow App Passwords.

## 11. Environment variables

### `frontend/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | *(empty)* | Optional. Leave unset: the app calls the relative path `/api/...` (same domain in production, forwarded to `localhost:8000` by the Vite dev server). Set it only for an API on another domain. |

The frontend needs **no** environment variables and contains **no secrets** (anything named `VITE_*` ends up in the browser). Contact details and currency come from the backend's public `/api/config` endpoint.

### `backend/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `APP_ENV` | `development` | `production` disables the API docs and enables HSTS. |
| `DATABASE_URL` | `sqlite:///./assignmate.db` | SQLAlchemy URL. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated. |
| `SMTP_HOST` / `SMTP_PORT` | `smtp.gmail.com` / `587` | Use 587 (STARTTLS) or 465 (SSL). |
| `SMTP_USER` / `SMTP_PASSWORD` | — | Sending Gmail account and its App Password. |
| `AUTHOR_EMAIL` | — | Receives new-request notifications. |
| `EMAIL_FROM_NAME` | `AssignMate` | Display name in the From header. |
| `CURRENCY_CODE` / `CURRENCY_SYMBOL` | — | e.g. `GBP` / `£`. Left blank, prices show without a symbol and a "currency to be confirmed" note appears. |
| `WHATSAPP_NUMBER` | — | International format, digits only (e.g. `447700900123`). Powers the WhatsApp links. |
| `CONTACT_EMAIL` | — | Public contact email shown on the site. |
| `MAX_UPLOAD_SIZE_MB` | `10` | Per-file limit. |
| `MAX_UPLOAD_FILES` | `5` | Files per request. |
| `UPLOAD_DIR` | `./uploads` | Storage directory (relative to `backend/`). |
| `RATE_LIMIT_REQUESTS` / `RATE_LIMIT_WINDOW_SECONDS` | `5` / `600` | Submissions per IP per window. |
| `MIN_FORM_FILL_SECONDS` | `5` | Faster submissions are treated as bots. |
| `TRUST_PROXY_HEADERS` | `false` | Set `true` only behind a trusted reverse proxy. |
| `ADMIN_API_TOKEN` | — | Enables `/api/admin/*` when set. |
| `LOG_LEVEL` | `INFO` | Python log level. |

Never commit `.env` files. `.gitignore` already excludes them.

## 12. Running the frontend

```bash
cd frontend
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into frontend/dist
npm run preview    # serve the production build locally
```

## 13. Running the backend

```bash
cd backend
poetry run uvicorn app.main:app --reload --reload-include .env
```

- API: <http://localhost:8000>
- Health check: <http://localhost:8000/api/health>
- Interactive docs (development only): <http://localhost:8000/api/docs>

## 14. Running both together

Use two terminals:

```bash
# Terminal 1 – backend
cd backend
poetry run uvicorn app.main:app --reload --reload-include .env --port 8000
```

```bash
# Terminal 2 – frontend
cd frontend
npm run dev
```

Then open <http://localhost:5173>. The frontend calls `/api/...` on the same address, and the Vite dev server forwards those calls to the backend on port 8000 (see `vite.config.ts`), so no CORS is involved.

| Service | URL |
| --- | --- |
| Website | http://localhost:5173 |
| API | http://localhost:8000 |
| API docs | http://localhost:8000/api/docs |

## 15. API reference

All responses are JSON. Errors have the shape `{"detail": "...", "code": "...", "errors": [{"field", "label", "message"}]}`.

### `GET /api/health`
```json
{ "status": "ok", "service": "AssignMate", "database": "ok", "email_configured": true }
```

### `GET /api/config`
Public, non-secret settings used by the frontend: currency, weightage limits, upload limits, allowed file types, WhatsApp number, contact email, and support/project type labels.

### `POST /api/requests`  (multipart/form-data)

| Field | Required | Notes |
| --- | --- | --- |
| `full_name` | ✔ | 2–120 chars, must contain letters |
| `email` | ✔ | valid email |
| `country_code` | ✔ | e.g. `+44` |
| `whatsapp_number` | ✔ | 6–15 digits, without country code |
| `subject` | ✔ | 2–150 chars |
| `assignment_title` |  | ≤ 200 chars |
| `weightage` | ✔ | integer 1–100 |
| `submission_date` | ✔ | `YYYY-MM-DD`, not in the past |
| `submission_time` | ✔ | `HH:MM` |
| `project_type` | ✔ | `individual` or `group` |
| `support_types` | ✔ | repeat the field; one or more of `assignment_guidance`, `research_support`, `proofreading`, `referencing_support`, `tutoring`, `other` |
| `assignment_description` | ✔ | 20–5000 chars |
| `additional_notes` |  | ≤ 2000 chars |
| `accepted_terms` | ✔ | must be `true` |
| `files` |  | repeat for each file; PDF/DOC/DOCX |
| `form_elapsed_seconds` | ✔ | seconds spent on the form (spam check) |
| `company_website` |  | honeypot – must be empty |

Example:

```bash
curl -X POST http://localhost:8000/api/requests \
  -F full_name="Alex Morgan" -F email="alex@example.com" \
  -F country_code="+44" -F whatsapp_number="7700900123" \
  -F subject="Business Analytics" -F weightage=40 \
  -F submission_date=2030-01-15 -F submission_time=17:00 \
  -F project_type=individual -F support_types=proofreading -F support_types=tutoring \
  -F assignment_description="Guidance on structuring a 2,500 word report." \
  -F accepted_terms=true -F form_elapsed_seconds=60 \
  -F files=@brief.pdf
```

Response `201 Created`:

```json
{
  "reference_number": "AM-20261205-7KQ4XP",
  "created_at": "2026-12-05T10:12:00",
  "weightage": 40,
  "estimated_price": 65,
  "currency_code": "GBP",
  "currency_symbol": "£",
  "uploaded_files": [{ "name": "brief.pdf", "size_bytes": 48211 }],
  "email_status": "sent",
  "admin_notified": true,
  "confirmation_email_sent": true,
  "message": "Your request has been received. A confirmation email is on its way to your inbox."
}
```

Status codes: `201` created · `400` rejected as spam · `413` upload too large · `422` validation error · `429` rate limited · `500` server error (generic message only).

### `GET /api/requests/{reference_number}`
A status lookup that deliberately returns **no personal data**:
```json
{ "reference_number": "AM-20261205-7KQ4XP", "status": "received", "created_at": "…", "estimated_price": 65, "currency_code": "GBP", "documents_received": 1 }
```

### `POST /api/admin/notifications/retry?limit=50`
Requires the header `X-Admin-Token: <ADMIN_API_TOKEN>`. It retries undelivered notifications and sends only the emails still missing, so nothing is duplicated. It returns `404` when `ADMIN_API_TOKEN` is not set.

> Documents are uploaded with the main submission in a single multipart request, so no separate `/documents` endpoint is needed.

## 16. File uploads

- Allowed: `.pdf`, `.doc`, `.docx`. The extension, the declared MIME type **and** the file signature must all agree. DOCX files must contain `word/document.xml`.
- Limits: `MAX_UPLOAD_SIZE_MB` per file (default 10) and `MAX_UPLOAD_FILES` per request (default 5). A request-body size limit rejects oversized uploads before they are processed.
- Storage: `backend/uploads/<reference>/<random-uuid>.<ext>`. Original (sanitised) names are kept in the database. Files are **never** served publicly. Find them with `poetry run python -m app.cli show <reference>`.
- The frontend validates files instantly and shows real upload progress during submission.

## 17. Administrator tools

```bash
cd backend
poetry run python -m app.cli list                  # recent requests
poetry run python -m app.cli list --failed         # requests whose emails were not fully delivered
poetry run python -m app.cli show AM-20261205-7KQ4XP
poetry run python -m app.cli retry-emails          # resend missing notifications
poetry run python -m app.cli test-email            # check SMTP settings
```

Email status values: `sent` (both delivered), `partial` (one delivered), `failed` (neither delivered), `not_configured` (SMTP settings missing), `pending`.

## 18. Testing

Backend (pytest, 76 tests: health, config, CORS, request creation, persistence, validation, weightage, pricing, uploads, reference uniqueness, spam, rate limiting, email success/partial/failure/not-configured, retry, admin auth):

```bash
cd backend
poetry run pytest
```

Frontend (Vitest unit tests for pricing and validation, plus a strict TypeScript check):

```bash
cd frontend
npm test
npm run typecheck
```

Manual end-to-end checklist: navigation and smooth scrolling, mobile menu, every form step's validation, Back/Continue, editing from the review step, live pricing, file add/remove/reject, the declaration, double-click protection on submit, the success screen, a request saved in `app.cli list`, and emails received (once SMTP is configured).

## 19. Troubleshooting

| Problem | Fix |
| --- | --- |
| Form says it can't reach the server | Check that the backend is running on port 8000 (or set `API_PROXY_TARGET` before `npm run dev` if it runs elsewhere). |
| CORS error in the browser console | Set `FRONTEND_ORIGIN` to the exact site origin (scheme + host + port, no trailing slash) and restart the backend. |
| `SMTP authentication failed` | Use a Gmail **App Password**, not your normal password, and make sure 2-Step Verification is on. |
| Requests saved but `email_status = not_configured` | Fill `SMTP_USER`, `SMTP_PASSWORD` and `AUTHOR_EMAIL`, restart, then run `poetry run python -m app.cli retry-emails`. |
| `429 Too many requests` while testing | Raise `RATE_LIMIT_REQUESTS` in `.env` or restart the backend (with `RATE_LIMIT_BACKEND=memory` the counts are in memory). |
| `no such table: rate_limit_hits` (or any missing table) | Run `poetry run alembic upgrade head` in `backend/`. |
| `ModuleNotFoundError: app` | Run uvicorn from inside `backend/` (`cd backend` first). |
| Prices show no currency symbol | Set `CURRENCY_CODE` and `CURRENCY_SYMBOL` in `backend/.env`. |
| Port already in use | `poetry run uvicorn app.main:app --port 8001`, then start the frontend with `API_PROXY_TARGET=http://localhost:8001`. |
| Vite fails on an older Node | Use Node 20 or newer. |

## 20. Production deployment

**Vercel (recommended, one project for website + API):** follow [DEPLOYMENT.md](DEPLOYMENT.md).

**Your own server** (VM or container):

1. **Frontend**: run `npm run build` (set `VITE_API_BASE_URL=https://api.your-domain` only if the API is on another domain), and host `frontend/dist/` on any static host or CDN (Netlify, Vercel static, Cloudflare Pages, S3 + CloudFront, or Nginx).
2. **Backend**: on a VM or container:
   ```bash
   cd backend
   poetry install --without dev
   poetry run alembic upgrade head
   poetry run pip install "uvicorn[standard]"   # the server is a dev-only dependency (Vercel doesn't need it)
   APP_ENV=production poetry run uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1
   ```
   Put it behind Nginx or Caddy with HTTPS, set `TRUST_PROXY_HEADERS=true` and `FRONTEND_ORIGIN=https://your-domain`, and keep `--workers 1`. SQLite and the in-memory rate limiter are single-process by design. To scale out, move to PostgreSQL (change `DATABASE_URL`) and a shared rate limiter such as Redis or a proxy-level limit.
3. Keep `backend/assignmate.db` and `backend/uploads/` on a persistent, backed-up volume with permissions restricted to the service user.
4. Use a process manager (systemd, Docker restart policy or supervisord) and ship logs somewhere you can read them.
5. Optionally schedule `python -m app.cli retry-emails` (for example every 15 minutes with cron) so temporary Gmail outages heal themselves.

## 21. Security and privacy

- **Secrets** live only in `backend/.env`. The React app has no credentials, and `.env` files are git-ignored.
- **Validation** happens on the server (Pydantic) for every field. Frontend validation is only for user experience.
- **Sanitisation**: control and zero-width characters are stripped, whitespace is normalised, and email templates are auto-escaped (Jinja2). React escapes everything it renders.
- **Pricing** is recalculated on the server, and extra fields are rejected (`extra="forbid"`).
- **Uploads**: allow-listed types, signature checks, size and count limits, a body-size limit, random storage names, and no public serving.
- **Abuse protection**: per-IP rate limiting, a honeypot field, a minimum fill time and generic rejection messages.
- **Transport and headers**: strict CORS allow-list, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production. Use HTTPS in production.
- **Errors**: unexpected exceptions are logged server-side and users see only a generic message. API docs are disabled in production.
- **Data access**: the public status endpoint returns no personal data, admin endpoints need a token (compared in constant time), and the SQLite file is never exposed.
- **Logging**: email addresses are masked in logs. Request contents are not logged.
- **Retention**: decide how long to keep requests and documents, and delete old rows and `uploads/<reference>/` folders accordingly. Students' personal data should be handled under your local data-protection obligations (for example UK GDPR).
