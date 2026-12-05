'use client';

import React, { useState } from 'react';

export interface Defect {
  defect_id: number;
  plant_id: string;
  severity: 'MINOR_AMBER' | 'CRITICAL_RED';
  component: string;
  description: string;
  reported_by_name: string;
  created_at: string;
}

export interface User {
  user_id: number;
  full_name: string;
  role: 'OPERATOR' | 'SUPERVISOR' | 'FITTER';
  employee_code: string;
}

interface LockoutListProps {
  openDefects: Defect[];
  activeUser?: User;
  activeUserId: number;
  onRefresh: () => void;
  onBanner: (banner: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function LockoutList({
  openDefects,
  activeUser,
  activeUserId,
  onRefresh,
  onBanner,
}: LockoutListProps) {
  const [clearanceNotes, setClearanceNotes] = useState<{ [defectId: number]: string }>({});

  const handleClear = async (defectId: number) => {
    onBanner(null);
    const notes = clearanceNotes[defectId] || '';

    const res = await fetch('/api/lockouts/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        defectId,
        fitterId: activeUserId,
        clearanceNotes: notes,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      onBanner({ type: 'error', text: data.error });
    } else {
      onBanner({ type: 'success', text: `Defect cleared. Asset status updated to ${data.newStatus}.` });
      setClearanceNotes((prev) => ({ ...prev, [defectId]: '' }));
      onRefresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-xs text-slate-400 bg-slate-800 p-2.5 rounded">
        Logged in as <strong className="text-white">{activeUser?.full_name}</strong> ({activeUser?.role}). Only{' '}
        <span className="text-amber-400 font-semibold">FITTER</span> or{' '}
        <span className="text-amber-400 font-semibold">SUPERVISOR</span> roles can clear lockouts.
      </div>

      {openDefects.length === 0 ? (
        <p className="text-sm text-emerald-400 text-center py-6">No open defects or active lockouts.</p>
      ) : (
        openDefects.map((d) => (
          <div
            key={d.defect_id}
            className={`p-3.5 rounded-lg border space-y-2 ${
              d.severity === 'CRITICAL_RED'
                ? 'bg-red-950/30 border-red-700'
                : 'bg-amber-950/20 border-amber-700'
            }`}
          >
            <div className="flex justify-between items-center">
              <span className="font-black text-sm text-white">
                {d.plant_id} — {d.component}
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                  d.severity === 'CRITICAL_RED' ? 'bg-red-600 text-white' : 'bg-amber-500 text-slate-950'
                }`}
              >
                {d.severity}
              </span>
            </div>
            <p className="text-xs text-slate-300">{d.description}</p>
            <p className="text-[11px] text-slate-400">Reported by: {d.reported_by_name}</p>

            <div className="pt-2 flex gap-2">
              <input
                type="text"
                placeholder="Enter repair notes to sign off..."
                value={clearanceNotes[d.defect_id] || ''}
                onChange={(e) => setClearanceNotes({ ...clearanceNotes, [d.defect_id]: e.target.value })}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
              />
              <button
                onClick={() => handleClear(d.defect_id)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded text-xs"
              >
                Clear Tag
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
