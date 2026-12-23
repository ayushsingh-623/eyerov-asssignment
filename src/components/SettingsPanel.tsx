import {CheckCircle2, Download, LogIn, LogOut, PlayCircle} from 'lucide-react';
import {useRef, useState} from 'react';
import {api} from '../api/client.ts';
import type {Equipment, HealthStatus, User} from '../types/equipment.ts';
import {exportEquipmentCsv, formatExactTimestamp} from '../utils/format.ts';

interface SettingsPanelProps {
  user: User | null;
  equipment: Equipment[];
  onSignIn: () => void;
  onSignOut: () => void;
}

const WALKTHROUGH_CHAPTERS = [
  {sec: 0, time: '0:00', title: 'Overview', caption: 'This is the EyeROV Equipment Tracker — a full-stack app for managing marine ROV hardware in real time.'},
  {sec: 12, time: '0:12', title: 'Status summary & filtering', caption: 'The top summary strip counts units across Available, In Use, Maintenance, and Offline. Clicking any tile filters the table instantly.'},
  {sec: 24, time: '0:24', title: 'Live search & sorting', caption: 'Press slash anytime to jump to search — lookup works across name, serial number, and location, and every column header supports sorting.'},
  {sec: 36, time: '0:36', title: 'Table & card views', caption: 'Operators can switch between the compact table and a card layout with one click for quick dock checks.'},
  {sec: 48, time: '0:48', title: 'Item detail drawer', caption: 'Clicking any row opens a detail drawer showing serial numbers, assigned locations, technician notes, and exact update timestamps.'},
  {sec: 60, time: '1:00', title: 'Sign in & access control', caption: 'Read access is open to anyone, while write routes are protected by JWT authentication with one-click demo operator sign-in.'},
  {sec: 72, time: '1:12', title: 'Adding equipment', caption: 'Signed-in operators can add equipment with validation on both client and server. New records broadcast to connected tabs over WebSockets.'},
  {sec: 86, time: '1:26', title: 'Inline status updates', caption: 'Status can be updated inline right from the table. Other tabs update immediately, adjust summary counts, and show a brief notification.'},
  {sec: 100, time: '1:40', title: 'Activity log', caption: 'Every addition, status change, and removal is stored in the Activity log with who made the change and when.'},
  {sec: 110, time: '1:50', title: 'Settings & health check', caption: 'Settings includes CSV export, keyboard shortcuts, and a live database health check across FastAPI, SQLAlchemy, React, and Docker Compose.'},
];

export function SettingsPanel({user, equipment, onSignIn, onSignOut}: SettingsPanelProps) {
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showScript, setShowScript] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const checkServer = async () => {
    setChecking(true);
    setError(null);
    try {
      setHealth(await api.health());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setChecking(false);
    }
  };

  const jumpTo = (sec: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = sec;
    void videoRef.current.play().catch(() => {
      // Autoplay might be blocked; seeking still works
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* App walkthrough video */}
      <section className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <PlayCircle className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                App walkthrough
              </h2>
              <p className="text-xs text-neutral-500">
                2:00 overview of inventory, status updates, access control, and live sync.
              </p>
            </div>
          </div>

          <a
            href="/eyerov-walkthrough.mp4"
            download="eyerov-walkthrough.mp4"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download MP4
          </a>
        </div>

        <div className="bg-neutral-50 p-4">
          <video
            ref={videoRef}
            src="/eyerov-walkthrough.mp4"
            controls
            playsInline
            preload="metadata"
            className="w-full rounded-lg border border-neutral-200 bg-white aspect-video"
          />
        </div>

        <div className="border-t border-neutral-100 px-6 py-3 flex items-center justify-between">
          <span className="text-xs font-medium text-neutral-600">
            Chapters &amp; captions
          </span>
          <button
            type="button"
            onClick={() => setShowScript((prev) => !prev)}
            className="text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            {showScript ? 'Hide' : 'Show'}
          </button>
        </div>

        {showScript && (
          <ul className="divide-y divide-neutral-100 border-t border-neutral-100 max-h-[340px] overflow-y-auto">
            {WALKTHROUGH_CHAPTERS.map((ch) => (
              <li key={ch.sec}>
                <button
                  type="button"
                  onClick={() => jumpTo(ch.sec)}
                  className="flex w-full items-start gap-3 px-6 py-3 text-left transition-colors hover:bg-neutral-50 cursor-pointer"
                >
                  <span className="font-mono text-xs text-neutral-400 tabular-nums shrink-0 mt-0.5 w-10">
                    {ch.time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-semibold text-neutral-800">{ch.title}</span>
                    <p className="mt-0.5 text-xs text-neutral-600 leading-relaxed">
                      {ch.caption}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Account section */}
      <section className="rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-neutral-900">Operator account</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Changes to equipment records require an active operator session.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          {user ? (
            <>
              <div>
                <p className="text-sm font-medium text-neutral-900">{user.full_name}</p>
                <p className="text-xs text-neutral-500">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <div>
                <p className="text-sm font-medium text-neutral-900">Not signed in</p>
                <p className="text-xs text-neutral-500">
                  Demo login: <span className="font-mono text-neutral-700">operator@eyerov.com</span>{' '}
                  / <span className="font-mono text-neutral-700">eyerov123</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            </>
          )}
        </div>
      </section>

      {/* Export section */}
      <section className="rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-neutral-900">Data export</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Download the full equipment sheet including serial numbers, locations, and notes.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <span className="text-xs text-neutral-600 tabular-nums">
            {equipment.length} total records in inventory
          </span>
          <button
            type="button"
            onClick={() => exportEquipmentCsv(equipment)}
            disabled={equipment.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 cursor-pointer disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </section>

      {/* Keyboard shortcuts */}
      <section className="rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-neutral-900">Keyboard shortcuts</h2>
        </div>
        <div className="px-6 py-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="flex items-center justify-between sm:justify-start sm:gap-3">
            <kbd className="rounded border border-neutral-300 bg-neutral-50 px-1.5 py-0.5 font-mono text-[11px] text-neutral-700">
              /
            </kbd>
            <span className="text-neutral-600">Focus search</span>
          </div>
          <div className="flex items-center justify-between sm:justify-start sm:gap-3">
            <kbd className="rounded border border-neutral-300 bg-neutral-50 px-1.5 py-0.5 font-mono text-[11px] text-neutral-700">
              N
            </kbd>
            <span className="text-neutral-600">New equipment</span>
          </div>
          <div className="flex items-center justify-between sm:justify-start sm:gap-3">
            <kbd className="rounded border border-neutral-300 bg-neutral-50 px-1.5 py-0.5 font-mono text-[11px] text-neutral-700">
              Esc
            </kbd>
            <span className="text-neutral-600">Close dialog or drawer</span>
          </div>
        </div>
      </section>

      {/* Server status check */}
      <section className="rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Service status</h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Verify database connectivity and active sync connections.
            </p>
          </div>
          <button
            type="button"
            onClick={checkServer}
            disabled={checking}
            className="inline-flex h-8 items-center rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 cursor-pointer disabled:opacity-50"
          >
            {checking ? 'Checking...' : 'Check status'}
          </button>
        </div>
        {(health || error) && (
          <div className="px-6 py-3.5 text-xs">
            {health ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-neutral-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Healthy
                </span>
                <span className="tabular-nums">{health.equipment_count} records</span>
                <span className="tabular-nums">
                  {health.active_ws_connections} active client
                  {health.active_ws_connections === 1 ? '' : 's'}
                </span>
                <span className="font-mono text-neutral-500">
                  {formatExactTimestamp(health.timestamp)}
                </span>
              </div>
            ) : (
              <span className="text-red-700">{error}</span>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
