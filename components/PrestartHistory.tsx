import React from 'react';

export interface PrestartRecord {
  prestart_id: number;
  plant_id: string;
  trailer_id: string | null;
  start_smu: string;
  checklist_data: Record<string, string>;
  passed_overall: boolean;
  submitted_at: string;
  operator_name: string;
}

interface PrestartHistoryProps {
  prestarts: PrestartRecord[];
}

export default function PrestartHistory({ prestarts }: PrestartHistoryProps) {
  if (prestarts.length === 0) {
    return <p className="text-sm text-slate-400 text-center py-6">No pre-start logs recorded yet.</p>;
  }

  return (
    <div className="space-y-3 max-h-105 overflow-y-auto pr-1">
      {prestarts.map((p) => (
        <div
          key={p.prestart_id}
          className={`p-3 rounded-lg border text-xs ${
            p.passed_overall
              ? 'bg-slate-800/70 border-slate-700'
              : 'bg-red-950/30 border-red-800'
          }`}
        >
          <div className="flex justify-between items-center mb-1">
            <div>
              <span className="font-black text-sm text-white">{p.plant_id}</span>
              {p.trailer_id && (
                <span className="ml-1.5 text-sky-400 font-semibold">+ {p.trailer_id}</span>
              )}
              <span className="ml-2 text-slate-400">SMU: {p.start_smu}h</span>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                p.passed_overall ? 'bg-emerald-700 text-white' : 'bg-red-600 text-white'
              }`}
            >
              {p.passed_overall ? 'PASSED' : 'FAILED / LOCKOUT'}
            </span>
          </div>

          <div className="flex justify-between text-[11px] text-slate-400 mb-2">
            <span>Operator: <strong className="text-slate-300">{p.operator_name}</strong></span>
            <span>{new Date(p.submitted_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-700/70">
            {Object.entries(p.checklist_data || {}).map(([key, status]) => (
              <span
                key={key}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  status === 'PASS'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                    : 'bg-red-950 text-red-300 border border-red-800/60'
                }`}
              >
                {key.replace('_', ' ')}: {status}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}