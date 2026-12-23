import {X} from 'lucide-react';
import type {ToastItem} from '../types/equipment.ts';

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({toasts, onDismiss}: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-xs flex-col gap-2 pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const dotColor =
          toast.tone === 'success'
            ? 'bg-emerald-500'
            : toast.tone === 'warning'
              ? 'bg-amber-400'
              : toast.tone === 'error'
                ? 'bg-rose-400'
                : 'bg-gray-400';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-md border border-gray-300 bg-white px-3 py-2.5 shadow-sm"
          >
            <span aria-hidden="true" className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${dotColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-gray-900 leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-gray-500 leading-snug">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
