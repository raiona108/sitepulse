import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

interface DefectInput {
  targetAssetId: string; // Can be the prime mover OR the hooked trailer
  severity: 'MINOR_AMBER' | 'CRITICAL_RED';
  component: string;
  description: string;
}

export async function POST(req: NextRequest) {
  const { plantId, trailerId, operatorId, startSmu, checklistData, defects = [] } = await req.json();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Lock the primary machine row
    const assetRes = await client.query(
      'SELECT status, current_smu_hours FROM assets WHERE plant_id = $1 FOR UPDATE',
      [plantId]
    );

    if (assetRes.rowCount === 0) {
      throw new Error(`Machine ${plantId} not found.`);
    }

    const asset = assetRes.rows[0];

    if (asset.status === 'LOCKED_OUT') {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: `SAFETY BLOCK: ${plantId} is LOCKED OUT. Fitter sign-off required.` },
        { status: 403 }
      );
    }

    // 2. If a trailer is hooked up, lock and check its status too
    if (trailerId) {
      const trailerRes = await client.query(
        'SELECT status FROM assets WHERE plant_id = $1 FOR UPDATE',
        [trailerId]
      );
      if (trailerRes.rowCount === 0) {
        throw new Error(`Trailer ${trailerId} not found.`);
      }
      if (trailerRes.rows[0].status === 'LOCKED_OUT') {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `SAFETY BLOCK: Hooked trailer ${trailerId} is LOCKED OUT. Unhook or get fitter clearance.` },
          { status: 403 }
        );
      }
    }

    if (Number(startSmu) < Number(asset.current_smu_hours)) {
      throw new Error(`SMU hours (${startSmu}) cannot be lower than current hours (${asset.current_smu_hours}).`);
    }

    const hasAnyCritical = defects.some((d: DefectInput) => d.severity === 'CRITICAL_RED');

    // 3. Insert the Pre-Start record (linking trailer_id if present)
    const prestartRes = await client.query(
      `INSERT INTO prestarts (plant_id, trailer_id, operator_id, start_smu, checklist_data, passed_overall)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING prestart_id`,
      [plantId, trailerId || null, operatorId, startSmu, JSON.stringify(checklistData), !hasAnyCritical]
    );
    const prestartId = prestartRes.rows[0].prestart_id;

    // 4. Process defects and update statuses for each affected asset (Plant and/or Trailer)
    const assetsToUpdate = [plantId, ...(trailerId ? [trailerId] : [])];

    for (const d of defects as DefectInput[]) {
      const targetId = d.targetAssetId || plantId;
      await client.query(
        `INSERT INTO lockouts_defects (prestart_id, plant_id, reported_by, severity, component, description)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [prestartId, targetId, operatorId, d.severity, d.component, d.description]
      );
    }

    for (const targetId of assetsToUpdate) {
      const assetDefects = (defects as DefectInput[]).filter((d) => (d.targetAssetId || plantId) === targetId);
      const crit = assetDefects.some((d) => d.severity === 'CRITICAL_RED');
      const minor = assetDefects.some((d) => d.severity === 'MINOR_AMBER');

      let newStatus = 'OPERATIONAL';
      if (crit) newStatus = 'LOCKED_OUT';
      else if (minor) newStatus = 'CAUTION';

      if (targetId === plantId) {
        await client.query(
          'UPDATE assets SET status = $1, current_smu_hours = $2, updated_at = NOW() WHERE plant_id = $3',
          [newStatus, startSmu, targetId]
        );
      } else if (crit || minor) {
        await client.query(
          'UPDATE assets SET status = $1, updated_at = NOW() WHERE plant_id = $2',
          [newStatus, targetId]
        );
      }

      if (crit) {
        await client.query(
          `INSERT INTO site_messages (sender_id, plant_id, priority, body)
           VALUES ($1, $2, 'LOCKOUT_ALERT', $3)`,
          [operatorId, targetId, `CRITICAL LOCKOUT: ${targetId} tagged out on pre-start. Workshop inspection required.`]
        );
      }
    }

    await client.query('COMMIT');

    return NextResponse.json({
      message: hasAnyCritical
        ? `Safety Lockout triggered! Workshop notified.`
        : `Pre-start logged for ${plantId}${trailerId ? ` + ${trailerId}` : ''}.`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK');
    return NextResponse.json({ error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}


// This endpoint (POST /api/prestarts) handles pre-start submissions. If an operator logs a CRITICAL_RED defect, it automatically locks out the machine and sends an urgent workshop alert inside a single safe transaction.