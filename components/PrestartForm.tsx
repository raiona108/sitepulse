'use client';

import React, { useState } from 'react';
import { Asset } from './FleetBoard';

interface PrestartFormProps {
  poweredPlant: Asset[];
  trailers: Asset[];
  activeUserId: number;
  onRefresh: () => void;
  onBanner: (banner: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function PrestartForm({
  poweredPlant,
  trailers,
  activeUserId,
  onRefresh,
  onBanner,
}: PrestartFormProps) {
  const [selectedPlant, setSelectedPlant] = useState('PM-01');
  const [selectedTrailer, setSelectedTrailer] = useState('');
  const [startSmu, setStartSmu] = useState('6492.0');
  const [checks, setChecks] = useState({
    brakes_air: 'PASS',
    hydraulics_steering: 'PASS',
    tyres_tracks: 'PASS',
    estops_fire: 'PASS',
  });
  const [addDefect, setAddDefect] = useState(false);
  const [defectTarget, setDefectTarget] = useState('PLANT');
  const [defectSeverity, setDefectSeverity] = useState<'MINOR_AMBER' | 'CRITICAL_RED'>('CRITICAL_RED');
  const [defectComponent, setDefectComponent] = useState('Hydraulics');
  const [defectDescription, setDefectDescription] = useState('');

  const currentPlantObj = poweredPlant.find((a) => a.plant_id === selectedPlant);
  const canHookTrailer =
    currentPlantObj?.category.includes('Prime Mover') || currentPlantObj?.category.includes('Truck');

  const handlePlantSelect = (plantId: string) => {
    setSelectedPlant(plantId);
    setSelectedTrailer('');
    const found = poweredPlant.find((a) => a.plant_id === plantId);
    if (found) setStartSmu(found.current_smu_hours);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onBanner(null);

    const defectsPayload = addDefect
      ? [
          {
            targetAssetId: defectTarget === 'TRAILER' && selectedTrailer ? selectedTrailer : selectedPlant,
            severity: defectSeverity,
            component: defectComponent,
            description: defectDescription,
          },
        ]
      : [];

    const res = await fetch('/api/prestarts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plantId: selectedPlant,
        trailerId: canHookTrailer && selectedTrailer ? selectedTrailer : null,
        operatorId: activeUserId,
        startSmu: Number(startSmu),
        checklistData: checks,
        defects: defectsPayload,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      onBanner({ type: 'error', text: data.error });
    } else {
      onBanner({ type: 'success', text: data.message });
      setAddDefect(false);
      setDefectDescription('');
      onRefresh();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Powered Plant / Truck</label>
          <select
            value={selectedPlant}
            onChange={(e) => handlePlantSelect(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
          >
            {poweredPlant.map((p) => (
              <option key={p.plant_id} value={p.plant_id}>
                {p.plant_id} ({p.status})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Start SMU Hours</label>
          <input
            type="number"
            step="0.1"
            value={startSmu}
            onChange={(e) => setStartSmu(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
            required
          />
        </div>
      </div>

      {canHookTrailer && (
        <div className="bg-slate-800/60 p-3 rounded border border-sky-900/60">
          <label className="block text-xs text-sky-400 font-semibold mb-1">
            Hooked Trailer / Low Loader (Optional)
          </label>
          <select
            value={selectedTrailer}
            onChange={(e) => setSelectedTrailer(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm"
          >
            <option value="">-- Bobtail / No Trailer Attached --</option>
            {trailers.map((t) => (
              <option key={t.plant_id} value={t.plant_id}>
                {t.plant_id} — {t.category} ({t.rated_capacity_tonnes}t) [{t.status}]
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs">
        {Object.entries(checks).map(([key, val]) => (
          <div key={key} className="flex justify-between items-center bg-slate-800 p-2 rounded">
            <span className="capitalize text-slate-300">{key.replace('_', ' / ')}</span>
            <select
              value={val}
              onChange={(e) => setChecks({ ...checks, [key]: e.target.value })}
              className={`rounded px-1.5 py-0.5 font-bold ${
                val === 'PASS' ? 'bg-emerald-900 text-emerald-300' : 'bg-red-900 text-red-200'
              }`}
            >
              <option value="PASS">PASS</option>
              <option value="FAIL">FAIL</option>
            </select>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-slate-800">
        <label className="flex items-center gap-2 text-sm font-semibold text-amber-400 cursor-pointer">
          <input
            type="checkbox"
            checked={addDefect}
            onChange={(e) => setAddDefect(e.target.checked)}
            className="accent-red-600"
          />
          Report Defect or Trigger Safety Lockout
        </label>

        {addDefect && (
          <div className="mt-3 space-y-3 bg-slate-800/80 p-3 rounded border border-red-900/60">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Severity</label>
                <select
                  value={defectSeverity}
                  onChange={(e) => setDefectSeverity(e.target.value as 'MINOR_AMBER' | 'CRITICAL_RED')}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs font-bold text-red-400"
                >
                  <option value="CRITICAL_RED">CRITICAL RED (LOCKOUT)</option>
                  <option value="MINOR_AMBER">MINOR AMBER (CAUTION)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tag Which Unit?</label>
                <select
                  value={defectTarget}
                  onChange={(e) => setDefectTarget(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs"
                >
                  <option value="PLANT">{selectedPlant} (Truck/Plant)</option>
                  {selectedTrailer && <option value="TRAILER">{selectedTrailer} (Trailer)</option>}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Component</label>
              <input
                type="text"
                value={defectComponent}
                onChange={(e) => setDefectComponent(e.target.value)}
                placeholder="e.g., Brakes, Air Lines, Hydraulics"
                className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Fault Description</label>
              <textarea
                value={defectDescription}
                onChange={(e) => setDefectDescription(e.target.value)}
                placeholder="Describe the fault clearly for workshop fitters..."
                className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs"
                rows={2}
                required
              />
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-2.5 rounded text-sm transition"
      >
        SUBMIT PRE-START
      </button>
    </form>
  );
}
