export function parseUtcDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const normalized = iso.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(iso?: string | null): string {
  const d = parseUtcDate(iso);
  if (!d) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCategory(cat?: string): string {
  if (!cat) return 'Other';
  return cat
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function formatStatus(status?: string): string {
  if (!status) return 'Unknown';
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function statusColorClass(status: string): string {
  switch (status) {
    case 'available':
      return 'bg-emeraldBrand-50 text-emeraldBrand-700 border-emeraldBrand-200';
    case 'claimed':
    case 'assigned':
      return 'bg-harvest-50 text-harvest-700 border-harvest-200';
    case 'en_route_pickup':
    case 'picked_up':
    case 'en_route_delivery':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'delivered':
    case 'completed':
    case 'verified':
    case 'resolved':
      return 'bg-emeraldBrand-100 text-emeraldBrand-800 border-emeraldBrand-200';
    case 'expired':
    case 'rejected':
    case 'cancelled':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'pending':
    case 'open':
    case 'in_review':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-cream-200 text-ink-700 border-cream-300';
  }
}

export function foodTypeLabel(ft: string): string {
  if (ft === 'vegan') return 'Vegan';
  if (ft === 'non_veg') return 'Non-Veg';
  if (ft === 'veg') return 'Vegetarian';
  return 'Any';
}

export function toLocalDateTimeInput(offsetHours = 0): string {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(Math.round(n));
}

export const BENGALURU_PRESETS = [
  { label: 'Koramangala', lat: 12.9352, lon: 77.6245 },
  { label: 'Indiranagar', lat: 12.9719, lon: 77.6412 },
  { label: 'MG Road', lat: 12.9756, lon: 77.6066 },
  { label: 'Jayanagar', lat: 12.925, lon: 77.5938 },
  { label: 'Whitefield', lat: 12.9698, lon: 77.7499 },
];
