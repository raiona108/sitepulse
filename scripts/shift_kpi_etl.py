import os
from datetime import datetime, timedelta
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://mairehe-robinson:sitepulse123@127.0.0.1:5432/sitepulse"
)
SERVICE_WARNING_HOURS = 25.0
SHIFT_HOURS = 12.0


def run_shift_etl(shift_date: str, shift_type: str = "DAY"):
    conn = psycopg2.connect(DATABASE_URL)

    try:
        base_dt = datetime.strptime(shift_date, "%Y-%m-%d")
        start_time = base_dt.replace(hour=6) if shift_type.upper() == "DAY" else base_dt.replace(hour=18)
        end_time = start_time + timedelta(hours=SHIFT_HOURS)

        # 1. Extract live fleet, shift loads, and unresolved defects
        assets_df = pd.read_sql(
            "SELECT plant_id, asset_name, current_smu_hours, next_service_smu FROM assets",
            conn,
        )

        loads_df = pd.read_sql(
            """
            SELECT plant_id, COUNT(load_id) AS total_loads, COALESCE(SUM(tonnage), 0) AS total_tonnes
            FROM load_logs
            WHERE logged_at >= %s AND logged_at < %s
            GROUP BY plant_id
            """,
            conn,
            params=(start_time, end_time),
        )

        defects_df = pd.read_sql(
            """
            SELECT plant_id, COUNT(defect_id) AS open_defects_count
            FROM lockouts_defects
            WHERE is_resolved = FALSE
            GROUP BY plant_id
            """,
            conn,
        )

        # 2. Transform and compute shift KPIs
        kpi_df = assets_df.merge(loads_df, on="plant_id", how="left").merge(
            defects_df, on="plant_id", how="left"
        )
        kpi_df["total_loads"] = kpi_df["total_loads"].fillna(0).astype(int)
        kpi_df["total_tonnes"] = kpi_df["total_tonnes"].fillna(0.0).round(2)
        kpi_df["open_defects_count"] = kpi_df["open_defects_count"].fillna(0).astype(int)
        kpi_df["tonnes_per_hour"] = (kpi_df["total_tonnes"] / SHIFT_HOURS).round(2)
        kpi_df["hours_to_service"] = (kpi_df["next_service_smu"] - kpi_df["current_smu_hours"]).round(1)
        kpi_df["service_alert_triggered"] = kpi_df["hours_to_service"] <= SERVICE_WARNING_HOURS

        # 3. Load KPIs into daily_shift_kpis and trigger workshop service messages
        with conn.cursor() as cur:
            records = [
                (
                    shift_date,
                    shift_type.upper(),
                    row.plant_id,
                    int(row.total_loads),
                    float(row.total_tonnes),
                    float(row.tonnes_per_hour),
                    float(row.hours_to_service),
                    bool(row.service_alert_triggered),
                    int(row.open_defects_count),
                )
                for row in kpi_df.itertuples()
            ]

            execute_values(
                cur,
                """
                INSERT INTO daily_shift_kpis (
                    shift_date, shift_type, plant_id, total_loads, total_tonnes,
                    tonnes_per_hour, hours_to_service, service_alert_triggered, open_defects_count
                )
                VALUES %s
                ON CONFLICT (shift_date, shift_type, plant_id)
                DO UPDATE SET
                    total_loads = EXCLUDED.total_loads,
                    total_tonnes = EXCLUDED.total_tonnes,
                    tonnes_per_hour = EXCLUDED.tonnes_per_hour,
                    hours_to_service = EXCLUDED.hours_to_service,
                    service_alert_triggered = EXCLUDED.service_alert_triggered,
                    open_defects_count = EXCLUDED.open_defects_count,
                    generated_at = NOW();
                """,
                records,
            )

            for row in kpi_df[kpi_df["service_alert_triggered"]].itertuples():
                msg = (
                    f"SERVICE DUE ALERT: {row.plant_id} ({row.asset_name}) has "
                    f"{row.hours_to_service} SMU hours left before scheduled {row.next_service_smu}h service."
                )
                cur.execute(
                    """
                    INSERT INTO site_messages (sender_id, plant_id, priority, body)
                    SELECT 1, %s, 'URGENT', %s
                    WHERE NOT EXISTS (
                        SELECT 1 FROM site_messages
                        WHERE plant_id = %s AND body = %s AND created_at::date = %s::date
                    )
                    """,
                    (row.plant_id, msg, row.plant_id, msg, shift_date),
                )

        conn.commit()
        print(f"Shift KPI ETL complete for {shift_date} ({shift_type}):")
        print(kpi_df[["plant_id", "total_loads", "total_tonnes", "tonnes_per_hour", "hours_to_service"]])

    except Exception as e:
        conn.rollback()
        print(f"ETL Error: {e}")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    run_shift_etl(datetime.now().strftime("%Y-%m-%d"), "DAY")
