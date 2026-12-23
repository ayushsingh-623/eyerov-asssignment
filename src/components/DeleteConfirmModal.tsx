import {X} from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
    >
      <div className="w-full max-w-sm rounded-md border border-gray-300 bg-white p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <h2 id="delete-modal-title" className="text-base font-semibold text-gray-900">
            Delete item?
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-gray-600">
          Remove <span className="font-medium text-gray-900">{item.name}</span>{' '}
          ({formatEquipmentCode(item.id)}) from the list? This cannot be undone.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="h-9 rounded-md border border-gray-300 bg-white px-3.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(item)}
            disabled={submitting}
            className="h-9 rounded-md bg-gray-900 px-3.5 text-sm font-medium text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
