import {CheckCircle2, Info, TriangleAlert, X, XCircle} from 'lucide-react';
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
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : toast.tone === 'warning' ? (
            <TriangleAlert className="h-4 w-4 text-amber-600 shrink-0" />
          ) : toast.tone === 'error' ? (
            <XCircle className="h-4 w-4 text-red-600 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-neutral-500 shrink-0" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            className="animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-lg border border-neutral-200 bg-white px-3.5 py-3 shadow-md"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-neutral-900 leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] text-neutral-500 leading-snug">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
