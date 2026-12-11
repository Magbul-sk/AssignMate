# Deploying AssignMate to Vercel

This checklist puts the **website and the API in one Vercel project, on one domain**:

- `https://<your-project>.vercel.app/` → the React website (built from `frontend/`)
- `https://<your-project>.vercel.app/api/...` → the FastAPI backend (from `backend/`), running as a Vercel Function

The routing is in [`vercel.json`](vercel.json). It uses Vercel **Services**, which Vercel's docs recommend for "a FastAPI backend and a frontend in one project". Services are currently in **Beta**.

Work through the steps in order and tick each box. You will need:

- a GitHub account;
- a Vercel account (the free **Hobby** plan works);
- this project on your computer, with Poetry installed (you already have it).

> **Secrets rule:** passwords, tokens and connection strings go **only** into the Vercel dashboard or your local `backend/.env`. Never commit them, never put them in a `VITE_*` variable, and never paste them into a chat.

---

## What is different on Vercel (and why)

| On your computer | On Vercel | Why |
| --- | --- | --- |
| SQLite file `backend/assignmate.db` | Hosted **Postgres (Neon)** | Vercel's disk is read-only and temporary, so a database file would be lost. |
| Uploads saved in `backend/uploads/` | Private **Vercel Blob** store | Same reason. |
| Rate limit counted in memory | Counted in the **database** | Vercel runs several copies of the API at once. Memory is not shared between them, but the database is. |
| Emails sent just after replying | Emails sent **before** replying (`EMAIL_SEND_MODE=inline`) | Work after the reply is not guaranteed to run on Vercel. The student waits 2–4 seconds longer, and a failed email still never fails the request. |
| Missed emails resent every 5 minutes | Resent by a **daily cron job** | Nothing runs between requests on Vercel. The Hobby plan allows cron jobs at most **once a day**. |
| Uploads up to 10 MB each | **4 MB in total** per request | Vercel accepts request bodies of at most **4.5 MB**. |
| `alembic upgrade head` run by you | Same: **you** run it, from your computer | The app never changes the database structure by itself. |

Local development keeps working exactly as before (see [RUNNING.md](RUNNING.md)).

---

## Step 1: Put the code on GitHub

The project folder is not a git repository yet.

- [ ] Open PowerShell in the project folder:

  ```powershell
  cd C:\Users\magbu\OneDrive\Desktop\AssignMate
  ```
  ```powershell
  git init
  ```
  ```powershell
  git add .
  ```
  ```powershell
  git status
  ```

- [ ] **Check the list that `git status` prints.** It must NOT contain any of these:
  - `backend/.env`
  - `backend/assignmate.db`
  - anything in `backend/uploads/`, `backend/.venv/`, `frontend/node_modules/` or `frontend/dist/`

  `.gitignore` already excludes them. `.env.example` files are fine: they contain no secrets.

  If a secret file does appear, stop and run `git rm --cached <file>` before going on.
- [ ] Make the first commit:

  ```powershell
  git commit -m "AssignMate: ready for Vercel"
  ```
- [ ] On github.com, create a new **private** repository with no README, .gitignore or licence. Then run the two commands GitHub shows under "…or push an existing repository" (`git remote add origin …` and `git push -u origin main`). If your branch is called `master`, use that name.

## Step 2: Create the Vercel project

- [ ] At vercel.com, choose **Add New… → Project**, then **Import** your GitHub repository.
- [ ] Leave **Root Directory** as the repository root, which is the folder that contains `vercel.json`.
- [ ] Vercel should recognise the `services` in `vercel.json`. If the Framework Preset dropdown offers **Services**, choose it.
- [ ] Click **Deploy**. **This first deployment is expected to fail or show errors**, because the database and settings don't exist yet. You will redeploy in Step 7.

## Step 3: Create the Postgres database (Neon)

- [ ] In the project, open **Storage → Create Database → Neon (Postgres)** and follow the prompts. The free plan is enough. Pick a region close to your students.
- [ ] Connect it to this project. Tick **Production**. For **Preview**, either untick it or use Neon's preview branches, so that test deployments don't write into your real data.
- [ ] Check **Settings → Environment Variables**. Neon adds:
  - `DATABASE_URL`: the **pooled** connection, which the app uses;
  - `DATABASE_URL_UNPOOLED`: the **direct** connection, which you use for migrations;
  - a few other `PG…`/`POSTGRES_…` variables, which the app ignores.

  > The app uses NullPool on Postgres, so each request borrows one connection from Neon's pooler and returns it straight away. SSL (`sslmode=require`) is added automatically if the URL lacks it.

## Step 4: Create the tables (migrations, from your computer)

You run migrations by hand, once now and again whenever a new file appears in `backend/alembic/versions/`.

- [ ] In the Neon dashboard (or Vercel → Storage → your database), copy the **direct / unpooled** connection string. Its host does **not** contain `-pooler`.
- [ ] In PowerShell, set it for this window only. Paste the value between the quotes; it is not saved anywhere:

  ```powershell
  cd C:\Users\magbu\OneDrive\Desktop\AssignMate\backend
  ```
  ```powershell
  $env:DATABASE_URL="<paste the unpooled connection string here>"
  ```
  ```powershell
  poetry run alembic upgrade head
  ```

  You should see `Running upgrade -> 0001` and `Running upgrade 0001 -> 0002`.
- [ ] Remove the variable so later local commands use your local SQLite again:

  ```powershell
  Remove-Item Env:DATABASE_URL
  ```

## Step 5: Create the file storage (Vercel Blob)

- [ ] Open **Storage → Create → Blob**.
- [ ] Choose **Private** access. This cannot be changed later, and student documents must not have public links.
- [ ] Connect the store to this project (Production). Vercel adds the credentials, such as `BLOB_STORE_ID`, automatically. If the dialog offers **"Add a read-write token env var"**, tick it as well. That adds `BLOB_READ_WRITE_TOKEN`, a simple fallback the Python SDK also understands.

## Step 6: Set the environment variables

In **Settings → Environment Variables**, add the following for **Production**. Mark the secret ones as **Sensitive**.

**Required**

| Name | Value | Secret? |
| --- | --- | --- |
| `APP_ENV` | `production` | no |
| `STORAGE_BACKEND` | `blob` | no |
| `RATE_LIMIT_BACKEND` | `database` | no |
| `EMAIL_SEND_MODE` | `inline` | no |
| `MAX_TOTAL_UPLOAD_MB` | `4` | no |
| `SMTP_USER` | your Gmail address | no |
| `SMTP_PASSWORD` | your 16-character Gmail **App Password** (the same one as in `backend/.env`) | **yes** |
| `AUTHOR_EMAIL` | the inbox that receives new submissions | no |
| `CRON_SECRET` | a long random value. Create one with: `poetry run python -c "import secrets; print(secrets.token_urlsafe(32))"` | **yes** |

**Same as your local `backend/.env`** (copy the values you use there)

| Name | Notes |
| --- | --- |
| `CURRENCY_CODE`, `CURRENCY_SYMBOL` | Leave unset until the currency is confirmed. |
| `CONTACT_EMAIL`, `WHATSAPP_NUMBER` | Shown on the website. |
| `EMAIL_FROM_NAME` | Optional (default `AssignMate`). |
| `MAX_UPLOAD_SIZE_MB`, `MAX_UPLOAD_FILES` | Optional (defaults 10 and 5; the 4 MB total still applies). |
| `ADMIN_API_TOKEN` | Optional, **secret**. Enables `/api/admin/*`. |

**Added automatically, so don't type these:** `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (Step 3), the Blob credentials (Step 5), and `VERCEL` (set by Vercel itself).

**Not needed on Vercel:** `FRONTEND_ORIGIN` (the site and API share one domain, so there's no CORS), `UPLOAD_DIR`, `TRUST_PROXY_HEADERS`, `EMAIL_RETRY_INTERVAL_SECONDS`, `SMTP_HOST`/`SMTP_PORT` (the defaults are Gmail's), and anything starting with `VITE_` (the frontend needs no variables).

> If a required setting is missing, the API refuses to start, and the function log says exactly which one: "AssignMate cannot start on Vercel: …".

## Step 7: Deploy

- [ ] Go to **Deployments → ⋯ on the latest one → Redeploy**. Environment variable changes only take effect in a new deployment.
- [ ] Open the build log and check that both services built:
  - **web**: `npm run build`, output `dist`;
  - **api**: the Python dependencies were installed from `backend/pyproject.toml` (Python 3.12).

## Step 8: Recommended extra spam protection (Vercel Firewall)

The database rate limit already works. A firewall rule adds a second layer that stops floods before they reach (and cost) the API.

- [ ] Open **Firewall → Configure → New Rule**:
  - **If** Request Path **equals** `/api/requests`
  - **Then** Rate Limit: 20 requests per 60 seconds, keyed by **IP**, action **429**
- [ ] Save, then **Publish**. The Hobby plan allows one rate-limit rule per project.

## Step 9: Smoke test

Use your production URL (`https://<your-project>.vercel.app`).

- [ ] **API health:** open `/api/health`. Expect `"status": "ok"`, `"database": "ok"` and `"email_configured": true`.
- [ ] **Website:** open `/`. The page loads, the counter shows numbers, and the light/dark switch works.
- [ ] **Submit a request** through the form, using your own email and **one small PDF** (under 4 MB). You should get a reference number such as `AM-20261211-XXXXXX`. Write it down.
- [ ] **Database row:** check it from your computer:

  ```powershell
  cd C:\Users\magbu\OneDrive\Desktop\AssignMate\backend
  ```
  ```powershell
  $env:DATABASE_URL="<pooled DATABASE_URL from Vercel>"
  ```
  ```powershell
  poetry run python -m app.cli show AM-20261211-XXXXXX
  ```
  ```powershell
  Remove-Item Env:DATABASE_URL
  ```

  `email_status` should be `sent`, and the `file` line should say `Vercel Blob: requests/AM-…/….pdf`.
- [ ] **Emails:** the `AUTHOR_EMAIL` inbox gets "New form submission from …", and your test address gets the confirmation. Check spam folders too.
- [ ] **File upload:** in **Storage → your Blob store → Browser**, open `requests/<reference>/`. The PDF is there; download it and check that it opens.
- [ ] **Size limit:** try attaching files that add up to more than 4 MB. The form refuses them with a friendly message before sending.
- [ ] **Cron job:** in **Settings → Cron Jobs**, find `/api/cron/resend-emails` and click **Run**. The log shows `200` with `{"processed": 0, …}` when nothing is waiting.
- [ ] **Logs:** under **Logs**, look for `AssignMate API started (… vercel=True … storage=blob, rate_limit=database …)` and no errors.

If the emails didn't arrive, look in **Logs** for `SMTP delivery failed` or `SMTP authentication failed`. The request is still saved. Fix the setting and redeploy; the daily cron job, or `retry-emails` below, resends it.

---

## Running the admin tools against the live database

The admin CLI (`python -m app.cli …`) runs **only on your computer**, never on Vercel. It works against any database: set `DATABASE_URL` in the PowerShell window first, as in Step 9, then run any command:

```powershell
poetry run python -m app.cli list
```
```powershell
poetry run python -m app.cli list --failed
```
```powershell
poetry run python -m app.cli retry-emails
```

`retry-emails` and `test-email` send through the SMTP settings in your **local** `backend/.env`. `setup-email` only changes your local `.env`. On Vercel, change `SMTP_PASSWORD` in the dashboard and redeploy.

## Updating the site later

1. If you changed the database models, create a migration locally:

   ```powershell
   poetry run alembic revision --autogenerate -m "what changed"
   ```

   Then run Step 4 against Neon **before** pushing.
2. Commit and push to GitHub. Vercel builds and deploys `main` automatically, and you can roll back from **Deployments** if needed.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Log says "AssignMate cannot start on Vercel: …" | Set the setting it names (Step 6), then redeploy. |
| `relation "assignment_requests" does not exist` or `rate_limit_hits` missing | Run the migrations (Step 4). |
| `/api/...` returns the website or a 404 | Check that `vercel.json` is at the repository root and that the project's Root Directory is the repository root. If the build ignored the services, set the Framework Preset to **Services** in Project Settings. |
| The form says the upload is too large | The total limit is 4 MB on Vercel (Vercel rejects bodies over 4.5 MB). Students can send bigger files by email or WhatsApp. |
| `Vercel Blob upload failed` in the logs | Check that the Blob store is connected to the project for Production (Step 5), then redeploy. |
| Emails fail with `SMTP delivery failed: …` (not "authentication") | Vercel may be blocking the connection to Gmail. See the note below. |

**Note on Gmail from Vercel:** Vercel's docs don't say whether functions may open SMTP connections to Gmail (port 587). The smoke test above is how you find out. If it is blocked, the usual fix is an email API service, such as Resend or Postmark, called over HTTPS. That would be a small change to `email_service.py`.
