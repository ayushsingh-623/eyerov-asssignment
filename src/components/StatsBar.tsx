import type {Equipment, EquipmentStatus} from '../types/equipment.ts';
import {statusColorClasses} from '../utils/format.ts';

export type StatusFilterValue = 'All' | EquipmentStatus;

interface StatsBarProps {
  items: Equipment[];
  activeStatus: StatusFilterValue;
  onSelectStatus: (status: StatusFilterValue) => void;
}

const STAT_DEFS: Array<{key: StatusFilterValue; label: string}> = [
  {key: 'All', label: 'All units'},
  {key: 'Available', label: 'Available'},
  {key: 'In Use', label: 'In Use'},
  {key: 'Maintenance', label: 'Maintenance'},
  {key: 'Offline', label: 'Offline'},
];

export function StatsBar({items, activeStatus, onSelectStatus}: StatsBarProps) {
  const total = items.length;
  const counts: Record<StatusFilterValue, number> = {
    All: total,
    Available: 0,
    'In Use': 0,
    Maintenance: 0,
    Offline: 0,
  };

  for (const item of items) {
    counts[item.status] += 1;
  }

  return (
    <section
      aria-label="Equipment status summary"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 overflow-hidden rounded-xl border border-neutral-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-neutral-200"
    >
      {STAT_DEFS.map((stat) => {
        const count = counts[stat.key];
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const isActive = activeStatus === stat.key;
        const dotClass =
          stat.key === 'All' ? 'bg-slate-400' : statusColorClasses(stat.key).dot;

        return (
          <button
            key={stat.key}
            type="button"
            onClick={() => onSelectStatus(stat.key)}
            aria-pressed={isActive}
            className={`group flex flex-col items-start justify-between px-5 py-4 text-left transition-colors duration-150 cursor-pointer min-h-[92px] ${
              isActive
                ? 'bg-neutral-50 shadow-[inset_0_-2px_0_0_#737373]'
                : 'bg-white hover:bg-neutral-50/70'
            }`}
          >
            <span className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 group-hover:text-neutral-900 whitespace-nowrap">
              {stat.key !== 'All' && (
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dotClass}`} />
              )}
              {stat.label}
            </span>
            <div className="mt-2.5 flex w-full items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-neutral-900">
                {count}
              </span>
              <span className="font-mono text-xs tabular-nums text-neutral-400">
                {stat.key === 'All' ? '100%' : `${pct}%`}
              </span>
            </div>
          </button>
        );
      })}
    </section>
  );
}
