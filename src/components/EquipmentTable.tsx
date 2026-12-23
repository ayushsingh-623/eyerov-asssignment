import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BatteryCharging,
  Cable,
  Compass,
  Gamepad2,
  MapPin,
  Package,
  Pencil,
  Plus,
  Radar,
  Trash2,
} from 'lucide-react';
import type {Equipment, EquipmentStatus, EquipmentType} from '../types/equipment.ts';
import {
  formatEquipmentCode,
  formatExactTimestamp,
  formatRelativeTime,
} from '../utils/format.ts';
import {InlineStatusSelect} from './StatusBadge.tsx';

export type SortKey = 'id' | 'name' | 'type' | 'location' | 'status' | 'updated_at';
export type SortDirection = 'asc' | 'desc';

interface EquipmentTableProps {
  items: Equipment[];
  totalCount: number;
  loading: boolean;
  viewMode: 'table' | 'cards';
  updatingId: number | null;
  hasActiveFilters: boolean;
  sortKey: SortKey;
  sortDir: SortDirection;
  onSort: (key: SortKey) => void;
  onSelect: (item: Equipment) => void;
  onStatusChange: (item: Equipment, nextStatus: EquipmentStatus) => void;
  onEdit: (item: Equipment) => void;
  onDelete: (item: Equipment) => void;
  onResetFilters: () => void;
  onOpenAdd: () => void;
}

function TypeIcon({type}: {type: EquipmentType}) {
  const cls = 'h-3.5 w-3.5 text-neutral-400 shrink-0';
  switch (type) {
    case 'ROV':
      return <Compass className={cls} aria-hidden="true" />;
    case 'Sensor':
      return <Radar className={cls} aria-hidden="true" />;
    case 'Tether':
      return <Cable className={cls} aria-hidden="true" />;
    case 'Battery':
      return <BatteryCharging className={cls} aria-hidden="true" />;
    case 'Controller':
      return <Gamepad2 className={cls} aria-hidden="true" />;
    default:
      return <Package className={cls} aria-hidden="true" />;
  }
}

function SortIcon({
  column,
  activeKey,
  direction,
}: {
  column: SortKey;
  activeKey: SortKey;
  direction: SortDirection;
}) {
  if (column !== activeKey) {
    return <ArrowUpDown className="h-3 w-3 text-neutral-300" aria-hidden="true" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="h-3 w-3 text-neutral-700" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3 w-3 text-neutral-700" aria-hidden="true" />
  );
}

export function EquipmentTable({
  items,
  totalCount,
  loading,
  viewMode,
  updatingId,
  hasActiveFilters,
  sortKey,
  sortDir,
  onSort,
  onSelect,
  onStatusChange,
  onEdit,
  onDelete,
  onResetFilters,
  onOpenAdd,
}: EquipmentTableProps) {
  if (loading) {
    return (
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="border-b border-neutral-200 bg-neutral-50/70 px-5 py-3 text-xs font-medium text-neutral-500">
          Loading equipment...
        </div>
        <div className="divide-y divide-neutral-100">
          {Array.from({length: 6}).map((_, idx) => (
            <div key={idx} className="flex h-[58px] items-center gap-4 px-5">
              <div className="h-3.5 w-14 rounded bg-neutral-100" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 max-w-[240px] rounded bg-neutral-100" />
                <div className="h-2.5 max-w-[120px] rounded bg-neutral-100" />
              </div>
              <div className="hidden md:block h-3.5 w-28 rounded bg-neutral-100" />
              <div className="h-7 w-28 rounded bg-neutral-100" />
              <div className="hidden lg:block h-3.5 w-16 rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white px-6 py-16 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-400">
          <Package className="h-5 w-5" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-neutral-900">
          {totalCount === 0 ? 'No equipment logged yet' : 'No matching items'}
        </h3>
        <p className="mt-1 max-w-sm text-xs text-neutral-500">
          {totalCount === 0
            ? 'Add a vehicle, sensor, tether, or spare part to start tracking availability.'
            : 'Try clearing your search or adjusting the category and status filters.'}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && totalCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="h-9 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add equipment
          </button>
        </div>
      </div>
    );
  }

  if (viewMode === 'cards') {
    return (
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const isUpdating = updatingId === item.id;
          return (
            <article
              key={item.id}
              onClick={() => onSelect(item)}
              className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 transition-colors hover:border-neutral-300 hover:bg-neutral-50/40 cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                    <TypeIcon type={item.type} />
                    <span>{item.type}</span>
                    {item.serial_number && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] text-neutral-400">
                          {item.serial_number}
                        </span>
                      </>
                    )}
                  </div>
                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label={`Edit ${item.name}`}
                      className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item)}
                      aria-label={`Delete ${item.name}`}
                      className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-neutral-900 leading-snug">
                  {item.name}
                </h3>

                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-neutral-500">
                  <MapPin className="h-3.5 w-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.location || 'Kochi Lab — Bay A'}</span>
                </p>
              </div>

              <div
                className="mt-4 flex items-center justify-between gap-3 border-t border-neutral-100 pt-3.5"
                onClick={(e) => e.stopPropagation()}
              >
                <InlineStatusSelect
                  value={item.status}
                  itemName={item.name}
                  disabled={isUpdating}
                  onChange={(nextStatus) => onStatusChange(item, nextStatus)}
                />
                <span
                  title={formatExactTimestamp(item.updated_at)}
                  className="font-mono text-xs text-neutral-400 tabular-nums whitespace-nowrap"
                >
                  {formatRelativeTime(item.updated_at)}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  const headerBtn = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => onSort(key)}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer whitespace-nowrap"
    >
      {label}
      <SortIcon column={key} activeKey={sortKey} direction={sortDir} />
    </button>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50/70">
              <th scope="col" className="w-[88px] px-5 py-3 font-medium">
                {headerBtn('id', 'ID')}
              </th>
              <th scope="col" className="min-w-[230px] px-4 py-3 font-medium">
                {headerBtn('name', 'Equipment')}
              </th>
              <th scope="col" className="w-[116px] px-4 py-3 font-medium">
                {headerBtn('type', 'Category')}
              </th>
              <th
                scope="col"
                className="hidden md:table-cell min-w-[170px] px-4 py-3 font-medium"
              >
                {headerBtn('location', 'Location')}
              </th>
              <th scope="col" className="w-[155px] px-4 py-3 font-medium">
                {headerBtn('status', 'Status')}
              </th>
              <th
                scope="col"
                className="hidden sm:table-cell w-[112px] px-4 py-3 font-medium"
              >
                {headerBtn('updated_at', 'Updated')}
              </th>
              <th
                scope="col"
                className="w-[92px] px-5 py-3 text-right text-xs font-medium text-neutral-500"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-sm">
            {items.map((item) => {
              const isUpdating = updatingId === item.id;
              return (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className="h-[58px] transition-colors hover:bg-neutral-50/90 cursor-pointer"
                >
                  <td className="px-5 py-2.5 font-mono text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                    {formatEquipmentCode(item.id)}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-neutral-900 leading-snug line-clamp-1">
                      {item.name}
                    </div>
                    {item.serial_number && (
                      <div className="font-mono text-[11px] text-neutral-400 leading-tight mt-0.5">
                        {item.serial_number}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-neutral-600 whitespace-nowrap">
                    {item.type}
                  </td>
                  <td className="hidden md:table-cell px-4 py-2.5 text-xs text-neutral-600">
                    <span className="line-clamp-1">{item.location || 'Kochi Lab — Bay A'}</span>
                  </td>
                  <td
                    className="px-4 py-2.5 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <InlineStatusSelect
                      value={item.status}
                      itemName={item.name}
                      disabled={isUpdating}
                      onChange={(nextStatus) => onStatusChange(item, nextStatus)}
                    />
                  </td>
                  <td
                    title={formatExactTimestamp(item.updated_at)}
                    className="hidden sm:table-cell px-4 py-2.5 font-mono text-xs text-neutral-400 tabular-nums whitespace-nowrap"
                  >
                    {formatRelativeTime(item.updated_at)}
                  </td>
                  <td
                    className="px-5 py-2.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        aria-label={`Edit ${item.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label={`Delete ${item.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
