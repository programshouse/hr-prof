import axiosClient from '@/services/http/axiosClient';

export async function compareMedicalWriterHours({ year, month, threshold_percent }, signal) {
  // Same integration base as ProfSyncButton (these routes are outside /v1).
  const base = String(axiosClient.defaults.baseURL || '').replace(/\/+$/, '').replace(/\/v1$/, '');
  const { data } = await axiosClient.post(`${base}/integrations/prof/medical-writer-hours/compare`,
    { year, month, threshold_percent }, { signal });
  if (data?.status === false || !Array.isArray(data?.data)) {
    throw new Error(data?.message || 'Invalid comparison response');
  }
  return data.data;
}

// The comparison endpoint only returns hours and basic employee identifiers.
// Reuse the employee list's server-side filters and collect every matching page.
export async function getComparisonEmployeeMatches(filters, signal) {
  const { employment_type, ...rest } = filters;
  const params = { ...rest, ...(employment_type ? { contract_type: employment_type } : {}), limit: 100 };
  const codes = new Set();
  const ids = new Set();
  let page = 1;
  let lastPage = 1;
  do {
    const { data } = await axiosClient.get('/total-employees', { params: { ...params, page }, signal });
    const rows = Array.isArray(data?.data) ? data.data : data?.data?.data;
    if (data?.status === false || !Array.isArray(rows)) throw new Error(data?.message || 'Invalid employee list response');
    for (const employee of rows) {
      const code = String(employee.code ?? employee.employee_code ?? employee.employee?.code ?? employee.employee?.employee_code ?? '').trim().replace(/^0+(?=\d)/, '');
      if (code) codes.add(code);
      const id = employee.employee_id ?? employee.id ?? employee.employee?.employee_id ?? employee.employee?.id;
      if (id != null) ids.add(String(id));
    }
    const meta = data.meta || data.data?.meta || data.data || {};
    lastPage = Number(meta.last_page ?? (meta.total != null ? Math.ceil(Number(meta.total) / (Number(meta.per_page) || params.limit)) : 1));
    if (!Number.isFinite(lastPage) || lastPage < 0) throw new Error('Invalid employee pagination');
    page += 1;
  } while (page <= lastPage);
  return { codes, ids };
}
