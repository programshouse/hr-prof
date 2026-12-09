// Keep the API contract separate from React Hook Form's synthetic row IDs.
export function mapContractAllowances(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    type: String(row?.type ?? ''),
    amount: row?.amount ?? '',
    notes: row?.notes ?? '',
  }));
}

export function normalizeContractAllowances(rows) {
  return mapContractAllowances(rows).map((row) => {
    const type = row.type.trim();
    const amount = row.amount === '' ? NaN : Number(row.amount);
    if (!type || !Number.isFinite(amount) || amount < 0) {
      throw new Error('Each contract allowance needs a type and a valid non-negative amount.');
    }
    return { type, amount, notes: String(row.notes).trim() || null };
  });
}
