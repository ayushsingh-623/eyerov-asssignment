import {Download, LogIn, LogOut} from 'lucide-react';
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
  {sec: 0, time: '0:00', title: 'Overview', caption: 'This is the EyeROV Tracker, a web app for tracking lab hardware across open browser tabs.'},
  {sec: 6, time: '0:06', title: 'Top bar & live dot', caption: 'The top bar keeps navigation simple, with a live dot showing the WebSocket connection status.'},
  {sec: 12, time: '0:12', title: 'Status filters', caption: 'Status counters at the top show live totals. Clicking any button filters the list right away.'},
  {sec: 23, time: '0:23', title: 'Search & sorting', caption: 'Pressing slash jumps straight to search across names, serials, locations, and IDs. Every column header supports sorting.'},
  {sec: 39, time: '0:39', title: 'Card view', caption: 'Switch from the table to card view with one click for quick checks on a tablet or laptop.'},
  {sec: 50, time: '0:50', title: 'Detail panel', caption: 'Clicking any row opens a side panel with serial numbers, lab locations, notes, and exact timestamps.'},
  {sec: 62, time: '1:02', title: 'Sign in & access', caption: 'Anyone can browse the inventory. JWT login protects write routes, with registration and one-click demo access.'},
  {sec: 74, time: '1:14', title: 'Adding an item', caption: 'Signed-in users can add equipment with client and server validation. New items broadcast over WebSockets.'},
  {sec: 90, time: '1:30', title: 'Inline status change', caption: 'Status can be changed right from the table. Other tabs update without refreshing and show a brief notification.'},
  {sec: 103, time: '1:43', title: 'Delete confirmation', caption: 'Removing an item opens a confirmation dialog and broadcasts the removal to every connected tab.'},
  {sec: 112, time: '1:52', title: 'Activity log', caption: 'The Activity tab records every add, update, and delete along with who made it and when.'},
  {sec: 121, time: '2:01', title: 'Settings & health check', caption: 'Settings holds your account, CSV export, keyboard shortcuts, and a live database health check.'},
  {sec: 134, time: '2:14', title: 'Stack overview', caption: 'The repo includes FastAPI with SQLAlchemy, a Node preview server, tests, and Docker Compose.'},
];

export function SettingsPanel({user, equipment, onSignIn, onSignOut}: SettingsPanelProps) {
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showScript, setShowScript] = useState(false);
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
    void videoRef.current.play().catch(() => {});
  };

  return (
    <div className="max-w-3xl space-y-5">
      {/* Account */}
      <section className="rounded-md border border-gray-200 bg-white divide-y divide-gray-200">
        <div className="px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">Account</h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          {user ? (
            <>
              <div>
                <p className="text-sm font-medium text-gray-900">{user.full_name}</p>
                <p className="text-xs text-gray-500">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <div>
                <p className="text-sm text-gray-700">Not signed in</p>
                <p className="text-xs text-gray-500">
                  Demo: <span className="font-mono text-gray-700">operator@eyerov.com</span> /{' '}
                  <span className="font-mono text-gray-700">eyerov123</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-gray-900 px-3 text-xs font-medium text-white hover:bg-gray-800 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            </>
          )}
        </div>
      </section>

      {/* Export & Health */}
      <section className="rounded-md border border-gray-200 bg-white divide-y divide-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Export CSV</h2>
            <p className="text-xs text-gray-500 tabular-nums">
              {equipment.length} items currently in the list.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportEquipmentCsv(equipment)}
            disabled={equipment.length === 0}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Server status</h2>
            <p className="text-xs text-gray-500">Check database and WebSocket connections.</p>
          </div>
          <button
            type="button"
            onClick={checkServer}
            disabled={checking}
            className="inline-flex h-8 items-center rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
          >
            {checking ? 'Checking...' : 'Check'}
          </button>
        </div>
        {(health || error) && (
          <div className="px-4 py-2.5 text-xs bg-gray-50">
            {health ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-600">
                <span className="font-medium text-emerald-700">OK</span>
                <span>{health.equipment_count} items</span>
                <span>
                  {health.active_ws_connections} open{' '}
                  {health.active_ws_connections === 1 ? 'tab' : 'tabs'}
                </span>
                <span className="font-mono text-gray-500">
                  {formatExactTimestamp(health.timestamp)}
                </span>
              </div>
            ) : (
              <span className="text-red-700">{error}</span>
            )}
          </div>
        )}
      </section>

      {/* Shortcuts */}
      <section className="rounded-md border border-gray-200 bg-white px-4 py-3.5">
        <h2 className="text-sm font-semibold text-gray-900">Shortcuts</h2>
        <div className="mt-2.5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-600">
          <span className="inline-flex items-center gap-2">
            <kbd className="rounded border border-gray-300 bg-gray-50 px-1.5 py-0.5 font-mono text-gray-700">
              /
            </kbd>
            Search
          </span>
          <span className="inline-flex items-center gap-2">
            <kbd className="rounded border border-gray-300 bg-gray-50 px-1.5 py-0.5 font-mono text-gray-700">
              N
            </kbd>
            Add equipment
          </span>
          <span className="inline-flex items-center gap-2">
            <kbd className="rounded border border-gray-300 bg-gray-50 px-1.5 py-0.5 font-mono text-gray-700">
              Esc
            </kbd>
            Close popup
          </span>
        </div>
      </section>

      {/* App walkthrough video */}
      <section className="rounded-md border border-gray-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">App walkthrough</h2>
            <p className="text-xs text-gray-500">
              2:25 overview of inventory, status updates, access control, and live sync.
            </p>
          </div>

          <a
            href="/eyerov-walkthrough.mp4"
            download="eyerov-walkthrough.mp4"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download MP4
          </a>
        </div>

        <div className="bg-gray-50 p-3">
          <video
            ref={videoRef}
            src="/eyerov-walkthrough.mp4"
            controls
            playsInline
            preload="metadata"
            className="w-full rounded border border-gray-200 bg-white aspect-video"
          />
        </div>

        <div className="border-t border-gray-200 px-4 py-2.5 flex items-center justify-between">
          <span className="text-xs text-gray-600">Chapters &amp; captions</span>
          <button
            type="button"
            onClick={() => setShowScript((prev) => !prev)}
            className="text-xs text-gray-500 hover:text-gray-900 cursor-pointer"
          >
            {showScript ? 'Hide' : 'Show'}
          </button>
        </div>

        {showScript && (
          <ul className="divide-y divide-gray-200 border-t border-gray-200 max-h-[300px] overflow-y-auto">
            {WALKTHROUGH_CHAPTERS.map((ch) => (
              <li key={ch.sec}>
                <button
                  type="button"
                  onClick={() => jumpTo(ch.sec)}
                  className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-gray-50 cursor-pointer"
                >
                  <span className="font-mono text-xs text-gray-400 tabular-nums shrink-0 mt-0.5 w-9">
                    {ch.time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-medium text-gray-800">{ch.title}</span>
                    <p className="mt-0.5 text-xs text-gray-500 leading-relaxed">
                      {ch.caption}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
