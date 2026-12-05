import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(req: NextRequest) {
  const { plantId, operatorId, materialType, tonnage, origin, destination } = await req.json();

  try {
    const assetRes = await pool.query('SELECT status FROM assets WHERE plant_id = $1', [plantId]);
    if (assetRes.rowCount === 0) {
      return NextResponse.json({ error: 'Machine not found.' }, { status: 404 });
    }
    if (assetRes.rows[0].status === 'LOCKED_OUT') {
      return NextResponse.json(
        { error: `Cannot log loads: ${plantId} is currently LOCKED OUT.` },
        { status: 403 }
      );
    }

    await pool.query(
      `INSERT INTO load_logs (plant_id, operator_id, material_type, tonnage, origin, destination)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [plantId, operatorId, materialType, Number(tonnage), origin, destination]
    );

    return NextResponse.json({ message: `Load logged for ${plantId} (${tonnage}t).` });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
