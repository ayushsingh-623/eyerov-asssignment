import {RefreshCw} from 'lucide-react';
import type {FeedEntry, WsConnectionState} from '../types/equipment.ts';
import {
  formatEquipmentCode,
  formatExactTimestamp,
  formatRelativeTime,
} from '../utils/format.ts';
import {StatusBadge} from './StatusBadge.tsx';

interface LiveFeedPanelProps {
  entries: FeedEntry[];
  loading: boolean;
  connectionState: WsConnectionState;
  activeConnections: number;
  onRefresh: () => void;
}

export function LiveFeedPanel({
  entries,
  loading,
  connectionState,
  activeConnections,
  onRefresh,
}: LiveFeedPanelProps) {
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-neutral-500">
          Recent equipment updates and check-outs
          <span className="mx-2 text-neutral-300" aria-hidden="true">
            ·
          </span>
          <span className="tabular-nums">
            {activeConnections} active {activeConnections === 1 ? 'session' : 'sessions'}
          </span>
          {connectionState !== 'live' && (
            <>
              <span className="mx-2 text-neutral-300" aria-hidden="true">
                ·
              </span>
              <span className="capitalize text-amber-700">{connectionState}</span>
            </>
          )}
        </p>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        {loading ? (
          <div className="px-6 py-12 text-center text-xs text-neutral-400">
            Loading recent activity...
          </div>
        ) : entries.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-neutral-900">No activity recorded yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
              Updates will appear here when equipment is added, moved, or changes status.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {entries.map((entry) => {
              const verbLabel =
                entry.event === 'equipment_created'
                  ? 'Added'
                  : entry.event === 'equipment_updated'
                    ? 'Updated'
                    : 'Removed';
              const verbColor =
                entry.event === 'equipment_created'
                  ? 'text-emerald-700'
                  : entry.event === 'equipment_updated'
                    ? 'text-neutral-600'
                    : 'text-red-700';

              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-neutral-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-neutral-900">{entry.summary}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span className={`font-medium ${verbColor}`}>{verbLabel}</span>
                      <span aria-hidden="true" className="text-neutral-300">
                        ·
                      </span>
                      <span className="font-mono text-neutral-500 tabular-nums">
                        {formatEquipmentCode(entry.equipmentId)}
                      </span>
                      <span aria-hidden="true" className="text-neutral-300">
                        ·
                      </span>
                      <span className="truncate">{entry.actor}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {entry.status && <StatusBadge status={entry.status} />}
                    <span
                      title={formatExactTimestamp(entry.timestamp)}
                      className="font-mono text-xs text-neutral-400 tabular-nums whitespace-nowrap"
                    >
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
