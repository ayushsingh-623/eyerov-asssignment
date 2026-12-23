import {ChevronDown} from 'lucide-react';
import {EQUIPMENT_STATUSES, type EquipmentStatus} from '../types/equipment.ts';
import {statusColorClasses} from '../utils/format.ts';

interface StatusBadgeProps {
  status: EquipmentStatus;
}

export function StatusBadge({status}: StatusBadgeProps) {
  const styles = statusColorClasses(status);
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${styles.bg} ${styles.text} ${styles.border}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} />
      {status}
    </span>
  );
}

interface InlineStatusSelectProps {
  value: EquipmentStatus;
  itemName: string;
  disabled?: boolean;
  onChange: (nextStatus: EquipmentStatus) => void;
}

export function InlineStatusSelect({
  value,
  itemName,
  disabled = false,
  onChange,
}: InlineStatusSelectProps) {
  const styles = statusColorClasses(value);
  return (
    <div className="relative inline-flex items-center">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-2.5 h-2 w-2 rounded-full ${styles.dot}`}
      />
      <select
        aria-label={`Change status for ${itemName}`}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as EquipmentStatus)}
        className="h-8 appearance-none rounded-md border border-neutral-200 bg-white pl-6 pr-7 text-xs font-medium text-neutral-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed hover:bg-neutral-50 hover:border-neutral-300 focus:outline-none focus:ring-2 focus:ring-neutral-200"
      >
        {EQUIPMENT_STATUSES.map((st) => (
          <option key={st} value={st} className="bg-white text-neutral-800">
            {st}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-neutral-400"
      />
    </div>
  );
}
