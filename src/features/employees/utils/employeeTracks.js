// Parent categories only; the API receives one title, never an array or a boolean.
export const EMPLOYEE_TRACKS = [
  'Result',
  'Discussion',
  'Protocol - P&M',
  'Review',
  'Paper from thesis',
  'Paper from zero',
  'Print',
  'Systematic review and Meta-analysis',
];

export function normalizeTrack(value) {
  if (typeof value !== 'string') return '';
  const title = value.trim().toLowerCase();
  return EMPLOYEE_TRACKS.find((track) => track.toLowerCase() === title) ?? '';
}
