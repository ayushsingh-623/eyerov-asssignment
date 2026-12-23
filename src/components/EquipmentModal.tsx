import {X} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {
  EQUIPMENT_STATUSES,
  EQUIPMENT_TYPES,
  type Equipment,
  type EquipmentInput,
  type EquipmentStatus,
  type EquipmentType,
} from '../types/equipment.ts';

interface EquipmentModalProps {
  open: boolean;
  editingItem: Equipment | null;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (payload: EquipmentInput) => Promise<void>;
}

const LOCATION_SUGGESTIONS = [
  'Kochi Lab — Bay A',
  'Kochi Field Team — Dock B',
  'Sensor Cabinet 1',
  'Mechanical Bench 1',
  'Mechanical Bench 2',
  'Calibration Bench',
  'Electronics Shop',
  'Charging Rack 1',
  'Storage Rack 1',
  'Storage Rack 3',
];

export function EquipmentModal({
  open,
  editingItem,
  submitting,
  serverError,
  onClose,
  onSubmit,
}: EquipmentModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<EquipmentType>('ROV');
  const [status, setStatus] = useState<EquipmentStatus>('Available');
  const [serialNumber, setSerialNumber] = useState('');
  const [location, setLocation] = useState('Kochi Lab — Bay A');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(editingItem?.name ?? '');
    setType(editingItem?.type ?? 'ROV');
    setStatus(editingItem?.status ?? 'Available');
    setSerialNumber(editingItem?.serial_number ?? '');
    setLocation(editingItem?.location ?? 'Kochi Lab — Bay A');
    setNotes(editingItem?.notes ?? '');
    setValidationError(null);
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setValidationError('Enter a name of at least 2 characters.');
      return;
    }
    if (trimmed.length > 120) {
      setValidationError('Name must be 120 characters or fewer.');
      return;
    }
    setValidationError(null);
    await onSubmit({
      name: trimmed,
      type,
      status,
      serial_number: serialNumber.trim(),
      location: location.trim() || 'Kochi Lab — Bay A',
      notes: notes.trim(),
    });
  };

  const errorMessage = validationError || serverError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="equipment-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-md border border-gray-300 bg-white p-5 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="equipment-modal-title"
            className="text-base font-semibold text-gray-900"
          >
            {editingItem ? 'Edit equipment' : 'Add equipment'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div>
            <label htmlFor="equipment-name" className="block text-sm font-medium text-gray-700">
              Name
            </label>
            <input
              id="equipment-name"
              type="text"
              autoFocus
              required
              maxLength={120}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="e.g. ROV Tether 100m"
              className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="equipment-type" className="block text-sm font-medium text-gray-700">
                Type
              </label>
              <select
                id="equipment-type"
                value={type}
                onChange={(e) => setType(e.target.value as EquipmentType)}
                className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:border-gray-900 focus:outline-none"
              >
                {EQUIPMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="equipment-status" className="block text-sm font-medium text-gray-700">
                Status
              </label>
              <select
                id="equipment-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as EquipmentStatus)}
                className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:border-gray-900 focus:outline-none"
              >
                {EQUIPMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="equipment-serial" className="block text-sm font-medium text-gray-700">
                Serial number
              </label>
              <input
                id="equipment-serial"
                type="text"
                maxLength={64}
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Optional"
                className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm font-mono text-gray-900 placeholder:font-sans placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="equipment-location" className="block text-sm font-medium text-gray-700">
                Location
              </label>
              <input
                id="equipment-location"
                type="text"
                list="eyerov-locations"
                maxLength={80}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Kochi Lab — Bay A"
                className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
              />
              <datalist id="eyerov-locations">
                {LOCATION_SUGGESTIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="equipment-notes" className="block text-sm font-medium text-gray-700">
              Notes
            </label>
            <textarea
              id="equipment-notes"
              rows={3}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none resize-none"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 rounded-md border border-gray-300 bg-white px-4 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-md bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800 cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingItem ? 'Save' : 'Add'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
