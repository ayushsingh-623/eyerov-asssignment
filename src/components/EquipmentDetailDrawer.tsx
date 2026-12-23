import {Pencil, Trash2, X} from 'lucide-react';
import {useEffect} from 'react';
import type {Equipment, EquipmentStatus} from '../types/equipment.ts';
import {
  formatEquipmentCode,
  formatExactTimestamp,
  formatRelativeTime,
} from '../utils/format.ts';
import {InlineStatusSelect} from './StatusBadge.tsx';

interface EquipmentDetailDrawerProps {
  item: Equipment | null;
  updating: boolean;
  onClose: () => void;
  onStatusChange: (item: Equipment, status: EquipmentStatus) => void;
  onEdit: (item: Equipment) => void;
  onDelete: (item: Equipment) => void;
}

export function EquipmentDetailDrawer({
  item,
  updating,
  onClose,
  onStatusChange,
  onEdit,
  onDelete,
}: EquipmentDetailDrawerProps) {
  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/25"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-gray-200 bg-white shadow-lg">
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-mono text-gray-500">
              {formatEquipmentCode(item.id)}
              {item.serial_number ? ` · ${item.serial_number}` : ''}
            </p>
            <h2
              id="drawer-title"
              className="mt-0.5 text-base font-semibold text-gray-900"
            >
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 text-sm">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <span className="text-gray-600">Status</span>
            <InlineStatusSelect
              value={item.status}
              itemName={item.name}
              disabled={updating}
              onChange={(nextStatus) => onStatusChange(item, nextStatus)}
            />
          </div>

          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-gray-500">Type</dt>
              <dd className="mt-1 font-medium text-gray-900">{item.type}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Serial number</dt>
              <dd className="mt-1 font-mono text-xs text-gray-900">
                {item.serial_number || '—'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-gray-500">Location</dt>
              <dd className="mt-1 text-gray-900">
                {item.location || 'Kochi Lab — Bay A'}
              </dd>
            </div>
          </dl>

          <div className="border-t border-gray-100 pt-4">
            <h3 className="text-xs text-gray-500">Notes</h3>
            <p className="mt-1.5 whitespace-pre-wrap rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
              {item.notes || 'No notes added.'}
            </p>
          </div>

          <div className="border-t border-gray-100 pt-4 space-y-1.5 text-xs text-gray-600">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500">Last updated</span>
              <span className="tabular-nums">
                {formatRelativeTime(item.updated_at)} ({formatExactTimestamp(item.updated_at)})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500">Created</span>
              <span className="tabular-nums">{formatExactTimestamp(item.created_at)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-5 py-3.5">
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-gray-900 px-3.5 text-sm font-medium text-white hover:bg-gray-800 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
