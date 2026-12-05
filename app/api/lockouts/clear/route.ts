import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(req: NextRequest) {
  const { defectId, fitterId, clearanceNotes } = await req.json();

  if (!defectId || !fitterId || !clearanceNotes?.trim()) {
    return NextResponse.json({ error: 'Fitter ID and repair notes are required.' }, { status: 400 });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. RBAC Check: Only FITTER or SUPERVISOR can clear lockouts
    const userRes = await client.query(
      'SELECT full_name, role, is_active FROM users WHERE user_id = $1',
      [fitterId]
    );

    if (userRes.rowCount === 0 || !userRes.rows[0].is_active) {
      throw new Error('Invalid user account.');
    }

    const user = userRes.rows[0];
    if (user.role !== 'FITTER' && user.role !== 'SUPERVISOR') {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: `ACCESS DENIED: Only a Fitter or Supervisor can clear lockouts (your role: ${user.role}).` },
        { status: 403 }
      );
    }

    // 2. Lock defect and asset rows
    const defectRes = await client.query(
      'SELECT plant_id, is_resolved, component FROM lockouts_defects WHERE defect_id = $1 FOR UPDATE',
      [defectId]
    );

    if (defectRes.rowCount === 0) throw new Error('Defect not found.');
    const defect = defectRes.rows[0];
    if (defect.is_resolved) throw new Error('This defect is already cleared.');

    await client.query('SELECT status FROM assets WHERE plant_id = $1 FOR UPDATE', [defect.plant_id]);

    // 3. Mark defect resolved
    await client.query(
      `UPDATE lockouts_defects
       SET is_resolved = TRUE, cleared_by = $1, clearance_notes = $2, cleared_at = NOW()
       WHERE defect_id = $3`,
      [fitterId, clearanceNotes.trim(), defectId]
    );

    // 4. Check if any OTHER defects remain open on this machine
    const remainingRes = await client.query(
      'SELECT severity FROM lockouts_defects WHERE plant_id = $1 AND is_resolved = FALSE',
      [defect.plant_id]
    );

    const hasCritical = remainingRes.rows.some((d) => d.severity === 'CRITICAL_RED');
    const hasMinor = remainingRes.rows.some((d) => d.severity === 'MINOR_AMBER');

    let newStatus = 'OPERATIONAL';
    if (hasCritical) newStatus = 'LOCKED_OUT';
    else if (hasMinor) newStatus = 'CAUTION';

    await client.query(
      'UPDATE assets SET status = $1, updated_at = NOW() WHERE plant_id = $2',
      [newStatus, defect.plant_id]
    );

    await client.query(
      `INSERT INTO site_messages (sender_id, plant_id, priority, body)
       VALUES ($1, $2, 'NORMAL', $3)`,
      [
        fitterId,
        defect.plant_id,
        `LOCKOUT CLEARED: ${user.full_name} cleared ${defect.component} on ${defect.plant_id}. Status: ${newStatus}.`,
      ]
    );

    await client.query('COMMIT');
    return NextResponse.json({ message: 'Lockout cleared.', newStatus });
  } catch (error: any) {
    await client.query('ROLLBACK');
    return NextResponse.json({ error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}

// operators can log haulage cycles (blocking locked-out machines from logging loads)