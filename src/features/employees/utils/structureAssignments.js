// The organization chart assignments are independent of task_manager.
export const STRUCTURE_ASSIGNMENT_FIELDS = [
  'structure_team_leader_ids',
  'structure_supervisor_ids',
];

// Keep undefined (not returned by the API) distinct from an explicit clear.
export function normalizeStructureIds(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'string') {
    if (!value.trim()) return null;
    try {
      value = JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  if (value === null) return null;
  if (!Array.isArray(value)) return undefined;

  const ids = [...new Set(value
    .map((id) => typeof id === 'number' || typeof id === 'string' ? Number(id) : NaN)
    .filter((id) => Number.isSafeInteger(id) && id > 0))];

  return ids.length ? ids : null;
}
