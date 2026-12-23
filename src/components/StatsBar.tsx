import type {Equipment, EquipmentStatus} from '../types/equipment.ts';
import {statusColorClasses} from '../utils/format.ts';

export type StatusFilterValue = 'All' | EquipmentStatus;

interface StatsBarProps {
  items: Equipment[];
  activeStatus: StatusFilterValue;
  onSelectStatus: (status: StatusFilterValue) => void;
}

const STAT_DEFS: Array<{key: StatusFilterValue; label: string}> = [
  {key: 'All', label: 'All'},
  {key: 'Available', label: 'Available'},
  {key: 'In Use', label: 'In Use'},
  {key: 'Maintenance', label: 'Maintenance'},
  {key: 'Offline', label: 'Offline'},
];

export function StatsBar({items, activeStatus, onSelectStatus}: StatsBarProps) {
  const counts: Record<StatusFilterValue, number> = {
    All: items.length,
    Available: 0,
    'In Use': 0,
    Maintenance: 0,
    Offline: 0,
  };

  for (const item of items) {
    counts[item.status] += 1;
  }

  return (
    <div
      aria-label="Filter by status"
      className="flex flex-wrap items-center gap-2"
    >
      {STAT_DEFS.map((stat) => {
        const count = counts[stat.key];
        const isActive = activeStatus === stat.key;
        const dotClass =
          stat.key === 'All' ? '' : statusColorClasses(stat.key).dot;

        return (
          <button
            key={stat.key}
            type="button"
            onClick={() => onSelectStatus(stat.key)}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors cursor-pointer ${
              isActive
                ? 'border-gray-900 bg-white font-medium text-gray-900'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900'
            }`}
          >
            {stat.key !== 'All' && (
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dotClass}`} />
            )}
            <span>{stat.label}</span>
            <span className="tabular-nums text-xs text-gray-500">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
