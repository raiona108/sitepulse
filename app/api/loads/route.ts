import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(req: NextRequest) {
  const { plantId, trailerId, operatorId, materialType, tonnage, origin, destination } = await req.json();

  try {
    const checkIds = [plantId, ...(trailerId ? [trailerId] : [])];
    const assetRes = await pool.query(
      'SELECT plant_id, status FROM assets WHERE plant_id = ANY($1)',
      [checkIds]
    );

    for (const row of assetRes.rows) {
      if (row.status === 'LOCKED_OUT') {
        return NextResponse.json(
          { error: `Cannot log load: ${row.plant_id} is currently LOCKED OUT.` },
          { status: 403 }
        );
      }
    }

    await pool.query(
      `INSERT INTO load_logs (plant_id, trailer_id, operator_id, material_type, tonnage, origin, destination)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [plantId, trailerId || null, operatorId, materialType, Number(tonnage), origin, destination]
    );

    return NextResponse.json({
      message: `Load logged: ${tonnage}t on ${plantId}${trailerId ? ` (${trailerId})` : ''}.`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
