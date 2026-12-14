// src/services/http/axiosClient.js
import axios from 'axios';
import { useAuthStore } from '../auth/auth.store';
import i18n from '@/i18n';
import { normalizeEmployeeNames, collectEmployeeNameReferences, employeeParts } from '@/lib/utils/normalizeEmployeeNames';
import { extractListRows } from '@/utils/extractListRows';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// Request interceptor
axiosClient.interceptors.request.use(
  (config) => {
    const { role, authSource } = useAuthStore.getState();
    const isEmployeeLogin = role === 'employee' || authSource === 'employee-login';
    const requestPath = String(config.url || '').split(/[?#]/)[0];
    if (isEmployeeLogin && /(?:^|\/)notifications(?:\/|$)/.test(requestPath)) {
      return Promise.reject(new axios.CanceledError('Notifications disabled for employee login'));
    }

    const token = localStorage.getItem('accessToken');

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    config.headers = config.headers || {};
    config.headers['Accept-Language'] = i18n.language;

    return config;
  },
  (error) => Promise.reject(error)
);

// Resolve missing preferred names before returning table data to React Query. Use raw
// axios for these auxiliary calls so they cannot recursively trigger this interceptor.
let employeeNameDirectory = null;
function getDirectory(config) {
  const token = localStorage.getItem('accessToken');
  if (!token) return null;
  const scope = `${config.baseURL}|${token}|${i18n.language}`;
  if (employeeNameDirectory?.scope === scope && employeeNameDirectory.expires > Date.now()) return employeeNameDirectory;
  const directory = {
    scope, expires: Date.now() + 60 * 1000, records: new Map(), pending: new Map(),
    listPromise: null, bulkPromise: null, queue: [], active: 0,
    options: { baseURL: config.baseURL, headers: { Authorization: `Bearer ${token}`, 'Accept-Language': i18n.language }, timeout: 8000 },
  };
  employeeNameDirectory = directory;
  return directory;
}
function remember(directory, row, fallbackId, verified = false) {
  const parts = employeeParts(row);
  if (!parts?.complete && !(verified && parts?.short)) return;
  const id = fallbackId ?? row.employee_id ?? row.employeeId ?? row.id;
  const code = row.employee_code ?? row.employeeCode ?? row.code ?? row.employee?.code;
  // Cache only the name fields and identifiers, not salary or personal records.
  const suffix = parts.suffix || '';
  const nameRecord = { id, code, preferred_name: parts.preferred || null, display_name: parts.short,
    [`first_name${suffix}`]: parts.first, [`middle_name${suffix}`]: parts.middle, [`last_name${suffix}`]: parts.last };
  const store = key => {
    const previous = directory.records.get(key);
    if (!previous?.preferred_name || nameRecord.preferred_name) directory.records.set(key, nameRecord);
  };
  if (id != null) store(String(id));
  if (code != null) store(`code:${code}`);
}
function known(directory, ref) {
  const record = ref.id ? directory.records.get(ref.id) : undefined;
  if (record && (ref.code == null || record.code == null || String(ref.code) === String(record.code))) return record;
  const byCode = ref.code != null ? directory.records.get(`code:${ref.code}`) : undefined;
  return !record && byCode && (!ref.id || String(byCode.id) === ref.id) ? byCode : undefined;
}
function loadList(directory) {
  if (!directory.listPromise) directory.listPromise = axios.get('/list', directory.options).then(({ data }) => {
    for (const row of extractListRows(data, ['employees'])) {
      remember(directory, row);
      const id = row.employee_id ?? row.id;
      const code = row.employee_code ?? row.code;
      if (id != null && code != null) directory.records.set(`identity:${code}`, String(id));
    }
  }).catch(() => {});
  return directory.listPromise;
}
function loadBulk(directory) {
  if (!directory.bulkPromise) directory.bulkPromise = (async () => {
    // The full employee resource may have preferred names that /list omits.
    // Read paginated rows only once per session cache; obey server permissions.
    let page = 1;
    let last = 1;
    do {
      const { data } = await axios.get('/employees', { ...directory.options, params: { page, limit: 200 } });
      const rows = extractListRows(data, ['employees']);
      for (const row of rows) {
        remember(directory, row);
        const id = row.employee_id ?? row.id;
        const code = row.employee_code ?? row.code;
        if (id != null && code != null) directory.records.set(`identity:${code}`, String(id));
      }
      const meta = data?.meta ?? data?.data?.meta ?? data?.data ?? data;
      last = Math.min(100, Number(meta?.last_page) || 1);
      if (!rows.length) break;
      page += 1;
    } while (page <= last);
  })().catch(() => {});
  return directory.bulkPromise;
}
function enqueueProfile(directory, id) {
  if (directory.pending.has(id)) return directory.pending.get(id);
  const promise = new Promise(resolve => {
    directory.queue.push(async () => {
      try {
        let fallback = null;
        for (const endpoint of [`/personal-data/${id}`, `/employees/${id}`]) {
          try {
            const { data } = await axios.get(endpoint, directory.options);
            const envelope = data?.data?.data ?? data?.data ?? data;
            const profile = envelope?.employee ?? envelope;
            if (!profile || typeof profile !== 'object' || Array.isArray(profile)) continue;
            const actualId = profile.employee_id ?? profile.employeeId ?? (envelope?.employee ? profile.id : undefined);
            if (actualId != null && String(actualId) !== String(id)) continue;
            const row = { ...envelope, ...profile, employee_id: id, applicant: profile.applicant ?? envelope?.applicant };
            const parts = employeeParts(row);
            if (parts?.preferred) { remember(directory, row, id); return; }
            if (parts?.short && (!fallback || (parts.first && parts.last))) fallback = row;
          } catch { /* Try the other authorized endpoint. */ }
        }
        if (fallback) remember(directory, fallback, id, true);
      } catch { /* retain the original name if lookup fails */ }
      finally { resolve(); }
    });
    drainProfiles(directory);
  });
  directory.pending.set(id, promise);
  return promise;
}
function drainProfiles(directory) {
  while (directory.active < 6 && directory.queue.length) {
    const job = directory.queue.shift();
    directory.active += 1;
    job().finally(() => { directory.active -= 1; drainProfiles(directory); });
  }
}
async function resolveDirectory(config, payload, path) {
  const refs = collectEmployeeNameReferences(payload, { path });
  if (!refs.length) return new Map();
  const directory = getDirectory(config);
  if (!directory) return new Map();
  for (const ref of refs) if (ref.complete) remember(directory, ref.record, ref.id);
  let missing = refs.filter(ref => !ref.complete && !known(directory, ref));
  if (!missing.length) return directory.records;
  if (/(?:^|\/)list\/?$/.test(path.split(/[?#]/)[0])) {
    for (const ref of refs) if (ref.id && ref.code != null) directory.records.set(`identity:${ref.code}`, ref.id);
  } else await loadList(directory);
  missing = missing.filter(ref => !known(directory, ref));
  if (missing.length > 10 || missing.some(ref => !ref.id && !directory.records.has(`identity:${ref.code}`))) {
    await loadBulk(directory);
    missing = missing.filter(ref => !known(directory, ref));
  }
  await Promise.all(missing.map(ref => {
    const id = ref.id || directory.records.get(`identity:${ref.code}`);
    return id ? enqueueProfile(directory, id).then(() => {
      if (ref.code != null && directory.records.has(id)) directory.records.set(`code:${ref.code}`, directory.records.get(id));
    }) : Promise.resolve();
  }));
  return directory.records;
}

// Response interceptor — no refresh, just handle 401 gracefully
axiosClient.interceptors.response.use(
  async (response) => {
    const path = String(response.config?.url || '');
    const method = String(response.config?.method || 'get').toLowerCase();
    if (method !== 'get' && /(?:^|\/)(?:employees|personal-data|applicants|applicant)(?:\/|$)/.test(path)) employeeNameDirectory = null;
    if (method !== 'get' || !response.data || typeof response.data !== 'object' || (typeof Blob !== 'undefined' && response.data instanceof Blob) || response.data instanceof ArrayBuffer) return response;
    let directory = new Map();
    try { directory = await resolveDirectory(response.config, response.data, path); } catch { /* original response remains usable */ }
    response.data = normalizeEmployeeNames(response.data, { path, directory });
    return response;
  },
  (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status;

    const { isAuthenticated, clearAuth, authSource, role } = useAuthStore.getState();
    const requestUrl = String(originalRequest.url || '');
    const isMeRequest = requestUrl.includes('/me');

    // Not logged in → just pass the error through (e.g. public forms)
    if (status === 401 && !isAuthenticated) {
      return Promise.reject(error);
    }

    // Logged in via SSO → don't force-logout on a stray 401
    // (e.g. /me not finalized yet on the backend)
    if (status === 401 && isAuthenticated && (authSource === 'sso' || isMeRequest)) {
      return Promise.reject(error);
    }

    // Employee-portal sessions: most HR-only endpoints correctly 401 for
    // this role (a permission boundary on the backend, not an invalid
    // token — confirmed via Postman, same token still returns 200 on the
    // routes it's actually allowed to hit). Don't nuke the whole session
    // over that; let the calling tab/component fail on its own (hide
    // itself / show empty state) instead of logging everyone out.
    if (status === 401 && isAuthenticated && role === 'employee' && !isMeRequest) {
      return Promise.reject(error);
    }

    // Logged in normally and token is genuinely invalid/expired → log out
    if (status === 401 && isAuthenticated) {
      clearAuth();
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default axiosClient;