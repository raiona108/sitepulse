cd ~/Coding/sitepulse
cat << 'EOF' > README.md
# SitePulse — Heavy Plant Pre-Start, Safety Lockout & Haulage Telemetry

**SitePulse** is a full-stack fleet operations and database system designed for open-pit mining, civil earthmoving, and heavy transport. It connects operators, workshop fitters, and supervisors in real time to manage pre-start inspections, enforce safety lockouts (LOTO), track shift haulage loads, and automate service interval alerts.

## Key Features

* **Separated Powered Plant & Trailer Tracking:** Tracks excavators (`EX`), dump trucks (`DT`), dozers (`DZ`), water carts (`WC`), prime movers (`PM`), and rigid trucks (`TK`) separately from unattached trailers (`TR` — end tippers, side tippers, belly dumpers, and 50t/100t low loaders). Operators can pair a prime mover with a trailer during pre-start and tag out either unit independently.
* **Atomic Safety Lockouts (LOTO):** Critical (`CRITICAL_RED`) defects automatically lock out the affected unit in PostgreSQL using row-level locking (`SELECT ... FOR UPDATE`) and block further pre-starts or load logging until cleared.
* **Role-Based Access Control (RBAC) & Audit Trails:** Separates `OPERATOR`, `FITTER`, and `SUPERVISOR` permissions. Only authorised fitters or supervisors can clear lockouts, and defects are never deleted—preserving a permanent sign-off history with repair notes and timestamps.
* **Automated Python Shift KPI Pipeline:** A Python (`pandas` + `psycopg2`) script summarises shift loads, calculates tonnes-per-hour (TPH), and triggers workshop alerts when plant approaches scheduled SMU service intervals.

## Tech Stack

* **Frontend & API:** Next.js (App Router), React, TypeScript, Tailwind CSS
* **Database:** PostgreSQL (`pg` connection pool, `JSONB` checklists, ACID transactions, partial indexes)
* **Data Pipeline:** Python 3, Pandas, Psycopg2

## Quick Start

1. **Create Database & Load Seed Fleet:**
   ```bash
   createdb sitepulse
   psql -d sitepulse -f db/schema.sql
   psql -d sitepulse -f db/seed.sql
   ```
2. **Configure Environment:**
   Copy `.env.example` to `.env.local` and set your `DATABASE_URL`.
3. **Run the Web Dashboard:**
   ```bash
   npm install
   npm run dev
   ```
4. **Run the Shift KPI & Service Alert Script:**
   ```bash
   python3 scripts/shift_kpi_etl.py
   ```
EOF
