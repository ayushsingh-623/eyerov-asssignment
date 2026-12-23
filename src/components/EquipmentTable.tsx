import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {Equipment, EquipmentStatus} from '../types/equipment.ts';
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
    return <ArrowUpDown className="h-3 w-3 text-gray-300" aria-hidden="true" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="h-3 w-3 text-gray-700" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3 w-3 text-gray-700" aria-hidden="true" />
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
      <div className="rounded-md border border-gray-200 bg-white px-4 py-12 text-center text-sm text-gray-500">
        Loading equipment...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-gray-200 bg-white px-6 py-14 text-center">
        <p className="text-sm font-medium text-gray-900">
          {totalCount === 0 ? 'No equipment yet' : 'No matching items'}
        </p>
        <p className="mt-1 text-sm text-gray-500">
          {totalCount === 0
            ? 'Add your first item to get started.'
            : 'Try clearing the search or changing the filters.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && totalCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="h-9 rounded-md border border-gray-300 bg-white px-3.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Clear filters
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-gray-900 px-3.5 text-sm font-medium text-white hover:bg-gray-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add equipment
          </button>
        </div>
      </div>
    );
  }

  if (viewMode === 'cards') {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const isUpdating = updatingId === item.id;
          return (
            <article
              key={item.id}
              onClick={() => onSelect(item)}
              className="flex flex-col justify-between rounded-md border border-gray-200 bg-white p-4 hover:border-gray-300 cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs text-gray-500">
                    {formatEquipmentCode(item.id)} · {item.type}
                  </span>
                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label={`Edit ${item.name}`}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item)}
                      aria-label={`Delete ${item.name}`}
                      className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-1.5 text-sm font-medium text-gray-900">
                  {item.name}
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  {item.location || 'Kochi Lab — Bay A'}
                  {item.serial_number ? ` · ${item.serial_number}` : ''}
                </p>
              </div>

              <div
                className="mt-4 flex items-center justify-between gap-3 border-t border-gray-100 pt-3"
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
                  className="text-xs text-gray-500 tabular-nums whitespace-nowrap"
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
      className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900 cursor-pointer whitespace-nowrap"
    >
      {label}
      <SortIcon column={key} activeKey={sortKey} direction={sortDir} />
    </button>
  );

  return (
    <div className="overflow-hidden rounded-md border border-gray-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th scope="col" className="w-[84px] px-4 py-2.5 font-medium">
                {headerBtn('id', 'ID')}
              </th>
              <th scope="col" className="min-w-[220px] px-4 py-2.5 font-medium">
                {headerBtn('name', 'Name')}
              </th>
              <th scope="col" className="w-[110px] px-4 py-2.5 font-medium">
                {headerBtn('type', 'Type')}
              </th>
              <th
                scope="col"
                className="hidden md:table-cell min-w-[160px] px-4 py-2.5 font-medium"
              >
                {headerBtn('location', 'Location')}
              </th>
              <th scope="col" className="w-[155px] px-4 py-2.5 font-medium">
                {headerBtn('status', 'Status')}
              </th>
              <th
                scope="col"
                className="hidden sm:table-cell w-[108px] px-4 py-2.5 font-medium"
              >
                {headerBtn('updated_at', 'Updated')}
              </th>
              <th
                scope="col"
                className="w-[88px] px-4 py-2.5 text-right text-xs font-medium text-gray-600"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-sm">
            {items.map((item) => {
              const isUpdating = updatingId === item.id;
              return (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className="hover:bg-gray-50 cursor-pointer"
                >
                  <td className="px-4 py-2.5 text-xs text-gray-500 font-mono tabular-nums whitespace-nowrap">
                    {formatEquipmentCode(item.id)}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-gray-900">{item.name}</div>
                    {item.serial_number && (
                      <div className="text-xs text-gray-500 font-mono">
                        {item.serial_number}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-sm text-gray-700 whitespace-nowrap">
                    {item.type}
                  </td>
                  <td className="hidden md:table-cell px-4 py-2.5 text-sm text-gray-600">
                    {item.location || 'Kochi Lab — Bay A'}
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
                    className="hidden sm:table-cell px-4 py-2.5 text-xs text-gray-500 tabular-nums whitespace-nowrap"
                  >
                    {formatRelativeTime(item.updated_at)}
                  </td>
                  <td
                    className="px-4 py-2.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        aria-label={`Edit ${item.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label={`Delete ${item.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-gray-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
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
