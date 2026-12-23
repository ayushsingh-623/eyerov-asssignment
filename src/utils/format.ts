import type {Equipment, EquipmentStatus} from '../types/equipment.ts';

export function formatEquipmentCode(id: number): string {
  return `EQ-${String(id).padStart(3, '0')}`;
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSeconds < 10) return 'Just now';
  if (diffSeconds < 60) return `${diffSeconds}s ago`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatExactTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function statusColorClasses(status: EquipmentStatus): {
  text: string;
  bg: string;
  border: string;
  dot: string;
} {
  switch (status) {
    case 'Available':
      return {
        text: 'text-neutral-700',
        bg: 'bg-neutral-50',
        border: 'border-neutral-200',
        dot: 'bg-emerald-500',
      };
    case 'In Use':
      return {
        text: 'text-neutral-700',
        bg: 'bg-neutral-50',
        border: 'border-neutral-200',
        dot: 'bg-sky-500',
      };
    case 'Maintenance':
      return {
        text: 'text-neutral-700',
        bg: 'bg-neutral-50',
        border: 'border-neutral-200',
        dot: 'bg-amber-400',
      };
    case 'Offline':
      return {
        text: 'text-neutral-700',
        bg: 'bg-neutral-50',
        border: 'border-neutral-200',
        dot: 'bg-rose-400',
      };
  }
}

export function exportEquipmentCsv(items: Equipment[]): void {
  const headers = [
    'ID',
    'Name',
    'Serial No.',
    'Type',
    'Status',
    'Location',
    'Notes',
    'Created At',
    'Updated At',
  ];
  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.join(','),
    ...items.map((item) =>
      [
        formatEquipmentCode(item.id),
        item.name,
        item.serial_number ?? '',
        item.type,
        item.status,
        item.location ?? '',
        item.notes ?? '',
        item.created_at,
        item.updated_at,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `eyerov-equipment-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
