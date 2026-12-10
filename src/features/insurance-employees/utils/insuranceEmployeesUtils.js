export function formatInsuranceMoney(value) {
  const number = Number(value ?? 0);

  if (!Number.isFinite(number)) return 'EGP0';

  return `EGP${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(number)}`;
}

export function formatInsuranceStartDate(value) {
  if (typeof value !== 'string') return '—';

  // Preserve the calendar date returned by the API without timezone conversion.
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})(?:$|[T ])/);
  if (!match || match[1] === '0000-00-00') return '—';

  const date = new Date(`${match[1]}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === match[1]
    ? match[1]
    : '—';
}

export function formatInsurancePercent(value) {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return '0%';
  return `${number}%`;
}

export function getEmployeeInitials(name = '') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return 'EM';

  const first = parts[0]?.charAt(0) || '';
  const last = parts.length > 1 ? parts[parts.length - 1]?.charAt(0) : parts[0]?.charAt(1) || '';

  return `${first}${last}`.toUpperCase();
}
