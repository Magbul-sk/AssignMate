# Running AssignMate locally: step by step

This guide shows you how to start the **backend** (FastAPI) and the **frontend** (React + Vite) on your computer.
Commands are written for **Windows PowerShell**. macOS/Linux equivalents are given where they differ.

You will use **two terminal windows**: one for the backend, one for the frontend. Both must stay open while you use the website.

---

## Part A: One-time setup

You only need to do this the first time (or after deleting `node_modules` / `.venv`).

### Step 1: Check the required software

Open PowerShell and run:

```powershell
node --version
```
```powershell
npm --version
```
```powershell
python --version
```
```powershell
poetry --version
```

You need **Node.js 20+**, **Python 3.11+** and **Poetry 2.x**.
If any command is "not recognized", install it first:

- Node.js: https://nodejs.org (LTS version)
- Python: https://www.python.org/downloads/ (tick **"Add python.exe to PATH"** during install)
- Poetry: https://python-poetry.org/docs/#installation

### Step 2: Open the project folder

```powershell
cd C:\Users\magbu\OneDrive\Desktop\AssignMate
```

(Adjust the path if you moved the project.)

### Step 3: Install the backend dependencies

```powershell
cd backend
```
```powershell
poetry install
```

This creates a virtual environment in `backend\.venv` and installs FastAPI, SQLAlchemy and the other dependencies.

Then create the database tables (run this again whenever you get a new version of the code):

```powershell
poetry run alembic upgrade head
```

### Step 4: Create the backend configuration file

```powershell
Copy-Item .env.example .env
```
macOS/Linux: `cp .env.example .env`

Open `backend\.env` in a text editor. The website **works without filling anything in**: requests are saved to the database, but no emails are sent.

> **Already done for AssignMate:** skip the `Copy-Item` command above (it would overwrite your settings). `backend\.env` already exists with `SMTP_USER`, `AUTHOR_EMAIL` and `CONTACT_EMAIL` set to `magbulsk8usa@gmail.com`.
> The only thing left is the Gmail App Password. Don't type it into the file by hand: from the `backend` folder run
> `poetry run python -m app.cli setup-email`. It asks for the password (hidden), checks it with Gmail, saves it,
> sends you a test email and offers to send emails for requests that were saved earlier. Then restart the backend.
> After that, every submitted request is emailed to magbulsk8usa@gmail.com, and the student gets a confirmation.

To turn on emails and contact details, fill in:

```
SMTP_USER=your-sending-account@gmail.com
SMTP_PASSWORD=your16charapppassword
AUTHOR_EMAIL=where-you-want-new-request-alerts@example.com
WHATSAPP_NUMBER=447700900123
CONTACT_EMAIL=hello@example.com
CURRENCY_CODE=GBP
CURRENCY_SYMBOL=£
```

`SMTP_PASSWORD` must be a **Gmail App Password**, not your normal Gmail password.
See section 10 of [README.md](README.md#10-creating-a-gmail-app-password) for how to create one.

### Step 5: Install the frontend dependencies

```powershell
cd ..\frontend
```
```powershell
npm install
```

### Step 6: Frontend configuration (nothing to do)

The frontend needs no configuration file. It calls `/api/...`, and `npm run dev` forwards those calls to the backend on port 8000.

Setup is complete.

---

## Part B: Starting the application (every time)

### Step 1: Start the backend (Terminal 1)

Open a PowerShell window and run:

```powershell
cd C:\Users\magbu\OneDrive\Desktop\AssignMate\backend
```
```powershell
poetry run uvicorn app.main:app --reload --reload-include .env
```

Wait until you see:

```
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Application startup complete.
```

The database (`backend\assignmate.db`) is created automatically on the first start.
**Leave this window open.**

> Always run this command from inside the `backend` folder, otherwise you get `ModuleNotFoundError: No module named 'app'`.

### Step 2: Check the backend is working

Open in your browser: **http://localhost:8000/api/health**

You should see something like:

```json
{"status":"ok","service":"AssignMate","database":"ok","email_configured":false}
```

(`email_configured` becomes `true` once SMTP is set up in `backend\.env`.)

### Step 3: Start the frontend (Terminal 2)

Open a **second** PowerShell window and run:

```powershell
cd C:\Users\magbu\OneDrive\Desktop\AssignMate\frontend
```
```powershell
npm run dev
```

Wait until you see:

```
  VITE v6.x.x  ready in ... ms
  ➜  Local:   http://localhost:5173/
```

**Leave this window open too.**

### Step 4: Open the website

Go to **http://localhost:5173** in your browser.

| What | Address |
| --- | --- |
| Website | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Health check | http://localhost:8000/api/health |
| Interactive API docs | http://localhost:8000/api/docs |

### Step 5: Submit a test request

1. Click **Submit Your Request**.
2. Complete the five steps (you can skip the document upload).
3. Tick the declaration and click **Submit My Request**.
4. You should see **"Your Request Has Been Received!"** with a reference number like `AM-20261205-7KQ4XP`.

To see saved requests, open a **third** terminal:

```powershell
cd C:\Users\magbu\OneDrive\Desktop\AssignMate\backend
```
```powershell
poetry run python -m app.cli list
```

---

## Part C: Stopping the application

In **each** terminal window (backend and frontend), press **Ctrl + C**.
If asked `Terminate batch job (Y/N)?`, type `Y` and press Enter.

Your data stays in `backend\assignmate.db` and `backend\uploads\` and is still there the next time you start.

---

## Part D: Useful extra commands

All run from the folder shown.

| Task | Folder | Command |
| --- | --- | --- |
| Run backend tests | `backend` | `poetry run pytest` |
| Run frontend tests | `frontend` | `npm test` |
| Type-check frontend | `frontend` | `npm run typecheck` |
| Build frontend for production | `frontend` | `npm run build` |
| List saved requests | `backend` | `poetry run python -m app.cli list` |
| Show one request in full | `backend` | `poetry run python -m app.cli show AM-XXXXXXXX-XXXXXX` |
| List requests whose emails failed | `backend` | `poetry run python -m app.cli list --failed` |
| Resend failed emails | `backend` | `poetry run python -m app.cli retry-emails` |
| Save + verify the Gmail App Password | `backend` | `poetry run python -m app.cli setup-email` |
| Send a test email to AUTHOR_EMAIL | `backend` | `poetry run python -m app.cli test-email` |

After you change `backend\.env`, restart the backend (Ctrl + C, then start it again).
After you change `frontend\.env`, restart the frontend.

---

## Part E: Common problems

| Problem | Solution |
| --- | --- |
| `poetry` / `npm` / `python` is not recognized | The tool isn't installed or isn't on PATH. Install it, then **close and reopen** PowerShell. |
| `ModuleNotFoundError: No module named 'app'` | You started uvicorn outside the `backend` folder. Run `cd backend` first. |
| Website says it **can't reach the AssignMate server** | The backend isn't running. Start it (Part B, Step 1) and check http://localhost:8000/api/health. |
| `Port 5173 is already in use` | Another copy of the frontend is running. Close it, or find it with `Get-NetTCPConnection -LocalPort 5173`. |
| `[Errno 10048] ... address already in use` (port 8000) | Another backend is running. Close it, or start on another port with `poetry run uvicorn app.main:app --reload --reload-include .env --port 8001` and start the frontend with `$env:API_PROXY_TARGET="http://localhost:8001"; npm run dev`. |
| CORS error in the browser console | Make sure `FRONTEND_ORIGIN=http://localhost:5173` in `backend\.env`, then restart the backend. |
| "Too many requests" after several test submissions | The rate limit is 5 per 10 minutes. Restart the backend, or raise `RATE_LIMIT_REQUESTS` in `backend\.env`. |
| Request saved but no email arrives | Check the SMTP values in `backend\.env`, run `poetry run python -m app.cli test-email`, then `poetry run python -m app.cli retry-emails`. |
| `SMTP authentication failed` | Use a Gmail **App Password** (requires 2-Step Verification), not your normal password. |
| PowerShell blocks `npm` scripts ("running scripts is disabled") | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use `npm.cmd run dev`. |

For architecture, API details and security notes, see [README.md](README.md). To put the site online on Vercel, see [DEPLOYMENT.md](DEPLOYMENT.md).
