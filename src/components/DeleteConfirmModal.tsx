import {AlertTriangle, X} from 'lucide-react';
import {useEffect} from 'react';
import type {Equipment} from '../types/equipment.ts';
import {formatEquipmentCode} from '../utils/format.ts';

interface DeleteConfirmModalProps {
  item: Equipment | null;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (item: Equipment) => Promise<void>;
}

export function DeleteConfirmModal({
  item,
  submitting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, submitting, onCancel]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
    >
      <div className="animate-modal-in w-full max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 id="delete-modal-title" className="mt-4 text-base font-semibold text-[#0A0A0A]">
          Delete equipment record?
        </h2>
        <p className="mt-1.5 text-sm text-neutral-500">
          <span className="font-mono text-xs text-neutral-700">
            {formatEquipmentCode(item.id)}
          </span>{' '}
          <span className="font-medium text-[#0A0A0A]">{item.name}</span> will be permanently
          removed from the database and synced across all open tabs.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="h-9 rounded-lg border border-[#E5E5E5] bg-white px-3.5 text-xs font-medium text-neutral-700 transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(item)}
            disabled={submitting}
            className="h-9 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-red-700 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {submitting ? 'Removing...' : 'Remove item'}
          </button>
        </div>
      </div>
    </div>
  );
}
