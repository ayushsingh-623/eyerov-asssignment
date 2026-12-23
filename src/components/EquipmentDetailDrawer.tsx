import {MapPin, Pencil, Trash2, X} from 'lucide-react';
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
      className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-neutral-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-6 py-5">
          <div className="min-w-0">
            <p className="font-mono text-xs text-neutral-500 tabular-nums">
              {formatEquipmentCode(item.id)}
              {item.serial_number ? ` · ${item.serial_number}` : ''}
            </p>
            <h2
              id="drawer-title"
              className="mt-1 text-base font-semibold text-neutral-900 leading-snug"
            >
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-md p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-5">
            <span className="text-xs font-medium text-neutral-500">Current status</span>
            <InlineStatusSelect
              value={item.status}
              itemName={item.name}
              disabled={updating}
              onChange={(nextStatus) => onStatusChange(item, nextStatus)}
            />
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-5 text-sm">
            <div>
              <dt className="text-xs text-neutral-500">Category</dt>
              <dd className="mt-1 font-medium text-neutral-900">{item.type}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Serial number</dt>
              <dd className="mt-1 font-mono text-xs text-neutral-900">
                {item.serial_number || '—'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-neutral-500">Location</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm text-neutral-900">
                <MapPin className="h-3.5 w-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                {item.location || 'Kochi Lab — Bay A'}
              </dd>
            </div>
          </dl>

          <div className="border-t border-neutral-100 pt-5">
            <h3 className="text-xs font-medium text-neutral-500">Technician notes</h3>
            <p className="mt-2 whitespace-pre-wrap rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-sm text-neutral-700 leading-relaxed">
              {item.notes || 'No maintenance or deployment notes recorded.'}
            </p>
          </div>

          <div className="border-t border-neutral-100 pt-5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">Last updated</span>
              <span
                className="font-mono text-neutral-700 tabular-nums"
                title={formatExactTimestamp(item.updated_at)}
              >
                {formatRelativeTime(item.updated_at)} ({formatExactTimestamp(item.updated_at)})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">Registered</span>
              <span className="font-mono text-neutral-700 tabular-nums">
                {formatExactTimestamp(item.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-neutral-200 bg-neutral-50/70 px-6 py-4">
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit details
          </button>
        </div>
      </div>
    </div>
  );
}
