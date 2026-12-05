'use client';

import React, { useState } from 'react';
import { Asset } from './FleetBoard';
import PrestartForm from './PrestartForm';
import LockoutList, { Defect, User } from './LockoutList';
import LoadForm from './LoadForm';
import PrestartHistory, { PrestartRecord } from './PrestartHistory';

export type { Defect, User, PrestartRecord };

interface ActionTabsProps {
  poweredPlant: Asset[];
  trailers: Asset[];
  openDefects: Defect[];
  prestarts: PrestartRecord[];
  activeUser?: User;
  activeUserId: number;
  onRefresh: () => void;
  onBanner: (banner: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function ActionTabs({
  poweredPlant,
  trailers,
  openDefects,
  prestarts,
  activeUser,
  activeUserId,
  onRefresh,
  onBanner,
}: ActionTabsProps) {
  const [activeTab, setActiveTab] = useState<'PRESTART' | 'WORKSHOP' | 'LOADS' | 'HISTORY'>('PRESTART');

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="grid grid-cols-4 border-b border-slate-800 text-[11px] font-bold">
        <button
          onClick={() => setActiveTab('PRESTART')}
          className={`py-3 text-center ${
            activeTab === 'PRESTART' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800'
          }`}
        >
          1. PRE-START
        </button>
        <button
          onClick={() => setActiveTab('WORKSHOP')}
          className={`py-3 text-center ${
            activeTab === 'WORKSHOP' ? 'bg-red-600 text-white' : 'text-slate-400 hover:bg-slate-800'
          }`}
        >
          2. LOCKOUTS ({openDefects.length})
        </button>
        <button
          onClick={() => setActiveTab('LOADS')}
          className={`py-3 text-center ${
            activeTab === 'LOADS' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800'
          }`}
        >
          3. LOADS
        </button>
        <button
          onClick={() => setActiveTab('HISTORY')}
          className={`py-3 text-center ${
            activeTab === 'HISTORY' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-800'
          }`}
        >
          4. HISTORY ({prestarts.length})
        </button>
      </div>

      <div className="p-5">
        {activeTab === 'PRESTART' && (
          <PrestartForm
            poweredPlant={poweredPlant}
            trailers={trailers}
            activeUserId={activeUserId}
            onRefresh={onRefresh}
            onBanner={onBanner}
          />
        )}

        {activeTab === 'WORKSHOP' && (
          <LockoutList
            openDefects={openDefects}
            activeUser={activeUser}
            activeUserId={activeUserId}
            onRefresh={onRefresh}
            onBanner={onBanner}
          />
        )}

        {activeTab === 'LOADS' && (
          <LoadForm
            poweredPlant={poweredPlant}
            trailers={trailers}
            activeUserId={activeUserId}
            onRefresh={onRefresh}
            onBanner={onBanner}
          />
        )}

        {activeTab === 'HISTORY' && <PrestartHistory prestarts={prestarts} />}
      </div>
    </section>
  );
}