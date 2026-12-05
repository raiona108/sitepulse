import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET() {
  try {
    const [assetsRes, defectsRes, usersRes, messagesRes, loadsRes, prestartsRes] = await Promise.all([
      pool.query(`
        SELECT 
          plant_id, asset_name, asset_class, category, rated_capacity_tonnes,
          current_smu_hours, next_service_smu, status,
          (next_service_smu - current_smu_hours) AS hours_to_service
        FROM assets
        ORDER BY asset_class ASC, plant_id ASC
      `),
      pool.query(`
        SELECT 
          d.defect_id, d.plant_id, d.severity, d.component, d.description, d.created_at,
          u.full_name AS reported_by_name
        FROM lockouts_defects d
        JOIN users u ON d.reported_by = u.user_id
        WHERE d.is_resolved = FALSE
        ORDER BY d.severity DESC, d.created_at DESC
      `),
      pool.query(`
        SELECT user_id, full_name, role, employee_code
        FROM users
        WHERE is_active = TRUE AND role != 'ADMIN'
        ORDER BY role, full_name
      `),
      pool.query(`
        SELECT 
          m.message_id, m.plant_id, m.priority, m.body, m.created_at,
          u.full_name AS sender_name, u.role AS sender_role
        FROM site_messages m
        JOIN users u ON m.sender_id = u.user_id
        ORDER BY m.created_at DESC
        LIMIT 15
      `),
      pool.query(`
        SELECT 
          plant_id,
          COUNT(load_id)::int AS loads_today,
          COALESCE(SUM(tonnage), 0)::float AS tonnes_today
        FROM load_logs
        WHERE logged_at >= CURRENT_DATE
        GROUP BY plant_id
      `),
      pool.query(`
        SELECT 
          p.prestart_id, p.plant_id, p.trailer_id, p.start_smu, 
          p.checklist_data, p.passed_overall, p.submitted_at,
          u.full_name AS operator_name
        FROM prestarts p
        JOIN users u ON p.operator_id = u.user_id
        ORDER BY p.submitted_at DESC
        LIMIT 20
      `),
    ]);

    return NextResponse.json({
      assets: assetsRes.rows,
      openDefects: defectsRes.rows,
      users: usersRes.rows,
      messages: messagesRes.rows,
      todaysLoads: loadsRes.rows,
      prestarts: prestartsRes.rows,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// We use Promise.all here
// Instead of waiting for the machine list to finish loading before asking for open defects, and then waiting for defects before asking for messages, Promise.all sends all five requests to the database at the exact same time. It cuts the page loading time down to a fraction of a second.
