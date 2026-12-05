'use client';

import React, { useState } from 'react';
import { Asset } from './FleetBoard';

interface LoadFormProps {
  poweredPlant: Asset[];
  trailers: Asset[];
  activeUserId: number;
  onRefresh: () => void;
  onBanner: (banner: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function LoadForm({
  poweredPlant,
  trailers,
  activeUserId,
  onRefresh,
  onBanner,
}: LoadFormProps) {
  const [loadPlant, setLoadPlant] = useState('DT-01');
  const [loadTrailer, setLoadTrailer] = useState('');
  const [materialType, setMaterialType] = useState('Overburden');
  const [tonnage, setTonnage] = useState('140');
  const [origin, setOrigin] = useState('Pit North Bench 4');
  const [destination, setDestination] = useState('Waste Dump East');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onBanner(null);

    const res = await fetch('/api/loads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plantId: loadPlant,
        trailerId: loadTrailer || null,
        operatorId: activeUserId,
        materialType,
        tonnage: Number(tonnage),
        origin,
        destination,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      onBanner({ type: 'error', text: data.error });
    } else {
      onBanner({ type: 'success', text: data.message });
      onRefresh();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Haul Unit</label>
          <select
            value={loadPlant}
            onChange={(e) => setLoadPlant(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
          >
            {poweredPlant.map((p) => (
              <option key={p.plant_id} value={p.plant_id}>
                {p.plant_id} ({p.category})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Trailer (If Applicable)</label>
          <select
            value={loadTrailer}
            onChange={(e) => setLoadTrailer(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
          >
            <option value="">None / Dump Truck</option>
            {trailers.map((t) => (
              <option key={t.plant_id} value={t.plant_id}>
                {t.plant_id} ({t.category})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Material / Float Item</label>
          <input
            type="text"
            value={materialType}
            onChange={(e) => setMaterialType(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Payload (Tonnes)</label>
          <input
            type="number"
            step="0.1"
            value={tonnage}
            onChange={(e) => setTonnage(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Origin</label>
          <input
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Destination</label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm"
            required
          />
        </div>
      </div>

      <button
        type="submit"
        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded text-sm"
      >
        RECORD HAULAGE LOAD
      </button>
    </form>
  );
}
