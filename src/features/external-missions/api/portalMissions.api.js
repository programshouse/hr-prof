import axiosClient from '@/services/http/axiosClient';

const ROOT = '/portal/missions';

function checkScope(payload, scope, expectArray = true) {
  if (payload?.status !== true || payload?.scope !== scope ||
      (expectArray ? !Array.isArray(payload.data) : !payload.data || Array.isArray(payload.data))) {
    throw new Error('The mission API did not confirm the requested employee scope.');
  }
  return payload;
}

export async function getPortalMissions(scope, params = {}, signal) {
  const response = await axiosClient.get(ROOT, { params: { ...params, scope }, signal });
  return checkScope(response.data, scope);
}

export async function getPortalMissionTeam(signal) {
  const response = await axiosClient.get(`${ROOT}/team-members`, { params: { scope: 'team' }, signal });
  return checkScope(response.data, 'team').data;
}

export async function createPortalMission(scope, values) {
  // Do not send HR-controlled fields or arbitrary employee IDs in personal mode.
  const payload = {
    destination: values.destination.trim(),
    purpose: values.purpose.trim(),
    start_date: values.start_date,
    end_date: values.end_date,
    ...(scope === 'team' ? { employee_ids: values.employee_ids.map(Number) } : {}),
  };
  const response = await axiosClient.post(ROOT, payload, { params: { scope } });
  return checkScope(response.data, scope, false);
}
