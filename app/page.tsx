'use client';

import React, { useEffect, useState } from 'react';
import FleetBoard, { Asset, LoadSummary } from '@/components/FleetBoard';
import ActionTabs, { Defect, User, PrestartRecord } from '@/components/ActionTabs';

interface SiteMessage {
  message_id: number;
  plant_id: string | null;
  priority: 'NORMAL' | 'URGENT' | 'LOCKOUT_ALERT';
  body: string;
  sender_name: string;
  sender_role: string;
  created_at: string;
}

export default function SitePulseDashboard() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [openDefects, setOpenDefects] = useState<Defect[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<SiteMessage[]>([]);
  const [todaysLoads, setTodaysLoads] = useState<LoadSummary[]>([]);
  const [prestarts, setPrestarts] = useState<PrestartRecord[]>([]);

  const [activeUserId, setActiveUserId] = useState<number>(5);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [msgPriority, setMsgPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');

  const fetchSiteData = async () => {
    try {
      const res = await fetch('/api/fleet');
      const data = await res.json();
      if (data.assets) setAssets(data.assets);
      if (data.openDefects) setOpenDefects(data.openDefects);
      if (data.users) setUsers(data.users);
      if (data.messages) setMessages(data.messages);
      if (data.todaysLoads) setTodaysLoads(data.todaysLoads);
      if (data.prestarts) setPrestarts(data.prestarts);
    } catch (err) {
      console.error('Failed to load fleet data', err);
    }
  };

  useEffect(() => {
    fetchSiteData();
  }, []);

  const poweredPlant = assets.filter((a) => a.asset_class === 'POWERED_PLANT');
  const trailers = assets.filter((a) => a.asset_class === 'TRAILER');
  const activeUser = users.find((u) => u.user_id === activeUserId);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderId: activeUserId,
        priority: msgPriority,
        body: newMessage,
      }),
    });

    if (res.ok) {
      setNewMessage('');
      fetchSiteData();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="bg-amber-500 text-slate-950 font-black px-2.5 py-1 rounded text-sm tracking-wider">
              SITEPULSE
            </span>
            <h1 className="text-xl font-bold tracking-tight">
              Heavy Plant Pre-Start, Lockout & Haulage Telemetry
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Peel / South-West Operations • Live PostgreSQL ACID State Machine & RBAC
          </p>
        </div>

        <div className="flex items-center gap-3 bg-slate-800 p-2 rounded-lg border border-slate-700">
          <label className="text-xs text-slate-400 uppercase font-semibold">Active User:</label>
          <select
            value={activeUserId}
            onChange={(e) => setActiveUserId(Number(e.target.value))}
            className="bg-slate-900 text-sm text-amber-400 font-semibold px-3 py-1.5 rounded border border-slate-600 focus:outline-none"
          >
            {users.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.full_name} ({u.role})
              </option>
            ))}
          </select>
        </div>
      </header>

      {banner && (
        <div
          className={`px-6 py-3 text-sm font-semibold flex justify-between items-center ${
            banner.type === 'error'
              ? 'bg-red-900/90 text-red-100 border-b border-red-700'
              : 'bg-emerald-900/90 text-emerald-100 border-b border-emerald-700'
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-xs underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <FleetBoard poweredPlant={poweredPlant} trailers={trailers} todaysLoads={todaysLoads} />

        <div className="lg:col-span-5 space-y-6">
          <ActionTabs
            poweredPlant={poweredPlant}
            trailers={trailers}
            openDefects={openDefects}
            prestarts={prestarts}
            activeUser={activeUser}
            activeUserId={activeUserId}
            onRefresh={fetchSiteData}
            onBanner={setBanner}
          />

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-3">
              Site Comms & Lockout Alerts
            </h2>

            <div className="space-y-2.5 max-h-60 overflow-y-auto mb-3 pr-1">
              {messages.map((m) => (
                <div
                  key={m.message_id}
                  className={`p-2.5 rounded text-xs border ${
                    m.priority === 'LOCKOUT_ALERT'
                      ? 'bg-red-950/40 border-red-800 text-red-100'
                      : m.priority === 'URGENT'
                      ? 'bg-amber-950/40 border-amber-800 text-amber-100'
                      : 'bg-slate-800/80 border-slate-700 text-slate-200'
                  }`}
                >
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span className="font-semibold text-slate-300">
                      {m.sender_name} ({m.sender_role})
                    </span>
                    <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p>{m.body}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendMessage} className="flex gap-2">
              <select
                value={msgPriority}
                onChange={(e) => setMsgPriority(e.target.value as 'NORMAL' | 'URGENT')}
                className="bg-slate-800 border border-slate-700 rounded px-2 text-xs"
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
              </select>
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Send message to pit & workshop..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-3 py-1.5 rounded text-xs"
              >
                Send
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
