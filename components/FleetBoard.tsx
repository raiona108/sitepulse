import React from 'react';

export interface Asset {
  plant_id: string;
  asset_name: string;
  asset_class: 'POWERED_PLANT' | 'TRAILER';
  category: string;
  rated_capacity_tonnes: string | null;
  current_smu_hours: string;
  next_service_smu: string;
  hours_to_service: string;
  status: 'OPERATIONAL' | 'CAUTION' | 'LOCKED_OUT' | 'IN_SERVICE';
}

export interface LoadSummary {
  plant_id: string;
  loads_today: number;
  tonnes_today: number;
}

interface FleetBoardProps {
  poweredPlant: Asset[];
  trailers: Asset[];
  todaysLoads: LoadSummary[];
}

export default function FleetBoard({ poweredPlant, trailers, todaysLoads }: FleetBoardProps) {
  const statusBadge = (status: Asset['status']) => {
    switch (status) {
      case 'LOCKED_OUT':
        return 'bg-red-600 text-white font-bold animate-pulse';
      case 'CAUTION':
        return 'bg-amber-500 text-slate-950 font-bold';
      case 'IN_SERVICE':
        return 'bg-blue-600 text-white font-semibold';
      default:
        return 'bg-emerald-600 text-white font-semibold';
    }
  };

  return (
    <div className="lg:col-span-7 space-y-6">
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-amber-400">Powered Plant & Prime Movers</h2>
          <span className="text-xs text-slate-400">{poweredPlant.length} Units Tracked</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {poweredPlant.map((asset) => {
            const hrsLeft = Number(asset.hours_to_service);
            const serviceDueSoon = hrsLeft <= 25;
            const loadStats = todaysLoads.find((l) => l.plant_id === asset.plant_id);

            return (
              <div
                key={asset.plant_id}
                className={`p-4 rounded-lg border ${
                  asset.status === 'LOCKED_OUT'
                    ? 'bg-red-950/30 border-red-700'
                    : 'bg-slate-800/70 border-slate-700'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-base font-black text-white">{asset.plant_id}</span>
                    <span className="ml-2 text-xs text-slate-400">{asset.category}</span>
                    <p className="text-xs text-slate-300 mt-0.5">{asset.asset_name}</p>
                  </div>
                  <span className={`text-[11px] px-2 py-0.5 rounded ${statusBadge(asset.status)}`}>
                    {asset.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-700/80 flex justify-between text-xs">
                  <span className="text-slate-400">
                    SMU: <strong className="text-slate-200">{asset.current_smu_hours}h</strong>
                  </span>
                  <span className={serviceDueSoon ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                    Service in: {hrsLeft.toFixed(1)}h
                  </span>
                </div>

                {loadStats && (
                  <div className="mt-1.5 text-xs text-emerald-400 font-medium">
                    Shift Output: {loadStats.loads_today} loads ({loadStats.tonnes_today}t)
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-sky-400">Trailers & Low Loaders</h2>
          <span className="text-xs text-slate-400">{trailers.length} Trailers</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {trailers.map((tr) => (
            <div
              key={tr.plant_id}
              className={`p-3.5 rounded-lg border ${
                tr.status === 'LOCKED_OUT'
                  ? 'bg-red-950/30 border-red-700'
                  : 'bg-slate-800/70 border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-sm font-black text-white">{tr.plant_id}</span>
                  <span className="ml-2 text-xs text-sky-300">
                    {tr.category} {tr.rated_capacity_tonnes ? `(${tr.rated_capacity_tonnes}t)` : ''}
                  </span>
                  <p className="text-xs text-slate-300 mt-0.5">{tr.asset_name}</p>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded ${statusBadge(tr.status)}`}>
                  {tr.status.replace('_', ' ')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
