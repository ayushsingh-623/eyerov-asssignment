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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {activeConnections} open {activeConnections === 1 ? 'tab' : 'tabs'} connected
          {connectionState !== 'live' ? ` (${connectionState})` : ''}
        </p>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <div className="overflow-hidden rounded-md border border-gray-200 bg-white">
        {loading ? (
          <div className="px-4 py-10 text-center text-sm text-gray-500">
            Loading activity...
          </div>
        ) : entries.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-gray-500">
            No changes logged yet.
          </div>
        ) : (
          <ul className="divide-y divide-gray-200">
            {entries.map((entry) => {
              const verbLabel =
                entry.event === 'equipment_created'
                  ? 'Added'
                  : entry.event === 'equipment_updated'
                    ? 'Updated'
                    : 'Deleted';

              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between hover:bg-gray-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-gray-900">{entry.summary}</p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {verbLabel} · {formatEquipmentCode(entry.equipmentId)} · {entry.actor}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {entry.status && <StatusBadge status={entry.status} />}
                    <span
                      title={formatExactTimestamp(entry.timestamp)}
                      className="text-xs text-gray-500 tabular-nums whitespace-nowrap"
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
