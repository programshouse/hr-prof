import { getEmployeePreferredName, employeeNameSources, resolveEmployeeDisplayName, getEmployeeNameFromParts } from './employeeDisplayName.js';

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (v, k) => Object.prototype.hasOwnProperty.call(v, k);
const validId = v => v != null && /^\d+$/.test(String(v)) && Number(v) > 0;
const nameKeys = ['name', 'full_name', 'name_en', 'name_ar', 'employee_name', 'employeeName', 'employee_full_name', 'employee_name_en', 'employee_name_ar', 'employeeFullName', 'full_name_en', 'display_name', 'displayName', 'formatted_name', 'formattedName', 'employee_full_name_ar', 'employee_full_name_en', 'employeeNameAr', 'employeeNameEn', 'employeeDisplayName', 'employee_display_name'];
const hasName = v => nameKeys.some(k => typeof v[k] === 'string') || typeof v.full_name_ar === 'string' || Boolean(getEmployeePreferredName(v));
const employeeRelations = new Set(['employee', 'employees', 'manager', 'managers', 'interviewer', 'interviewers', 'replaced_employee', 'replacement_employee', 'task_manager', 'task_managers', 'team_members', 'teamMembers', 'employee_name', 'head_managers', 'headManagers', 'subordinates', 'direct_reports', 'hiring_manager', 'line_manager', 'assigned_employee', 'assigned_employees', 'assignedEmployees', 'selected_employees', 'selectedEmployees', 'employee_details', 'employeeDetails', 'employee_data', 'employeeData', 'employee_list', 'employeeList', 'replacedEmployee', 'replacementEmployee', 'reporting_manager', 'direct_manager', 'supervisor']);
const listPath = /(?:^|\/)(?:list|head-managers|employees|total-employees|inactive-employees|insured-employees|freelancer-employees|employees-list|team-members|team-records|position-employees|employees-with-schedule-overrides|employees\/expiring-contracts|employees\/expiring-national-ids|salaries-employee-table|account-payroll-sheet|account-payroll-freelance-sheet|account-payroll-tasks-sheet|accountant-sheet|daily-report|salary\/summary|joined-employees|left-employees|list\/employees|tree-of-employees|employee-credentials|salary-changes\/all-employees|employees\/joined-during-period|employees\/left-during-period|personal-data)(?:\/\d+)?\/?$/;
const excludedPath = /(?:^|\/)(?:activity-logs|activity)(?:\/|$)/;
const envelopes = new Set(['data','items','rows','results','records','list','employees','employee_list','managers','head_managers','employeeList','employee_data','employeeData','members','children','nodes','entries']);
const explicitId = v => v.employee_id ?? v.employeeId ?? v.employee?.employee_id ?? v.employee?.id;
const code = v => v.employee_code ?? v.employeeCode ?? v.employee?.code ?? v.code;
const isEmployeeShape = v => (has(v, 'applicant_id') && !has(v, 'interviewer_id') && !has(v, 'interview_date') && !has(v, 'task_title') && !has(v, 'task_name')) || (isObject(v.applicant) && (has(v, 'code') || has(v, 'position_id'))) || (hasName(v) && code(v) != null && (has(v, 'insurance_percentage') || has(v, 'base_salary') || has(v, 'position_id') || has(v, 'shift_id')));

// Null/blank values in list or summary responses are not authoritative.
// Only a non-empty preferred name can skip a profile lookup.
export function employeeParts(value) {
  if (!isObject(value)) return null;
  const sources = employeeNameSources(value);
  const preferred = getEmployeePreferredName(value);
  const complete = Boolean(preferred);
  const short = preferred || resolveEmployeeDisplayName(value);
  const result = { preferred, short, complete };
  for (const item of sources) {
    for (const suffix of ['', '_ar']) {
      const first = item[`first_name${suffix}`] ?? (!suffix ? item.firstName : undefined);
      if (typeof first !== 'string' || !first.trim()) continue;
      return { ...result, first, middle: item[`middle_name${suffix}`] ?? (!suffix ? item.middleName : undefined), last: item[`last_name${suffix}`] ?? (!suffix ? item.lastName : undefined), suffix };
    }
  }
  return short || complete ? result : null;
}

function walk(payload, path, visit) {
  if (excludedPath.test(path)) return payload;
  const endpoint = path.split(/[?#]/)[0];
  const rootList = listPath.test(endpoint);
  const managerList = /(?:^|\/)(?:head-managers|tree-of-employees)\/?$/.test(endpoint);
  const hiringPath = /(?:^|\/)(?:applicants|interviews|candidates)(?:\/|$)/.test(endpoint);
  const relationNames = ['manager', 'interviewer', 'hiring_manager', 'line_manager', 'replaced_employee', 'replacement_employee', 'assigned_employee', 'reporting_manager', 'direct_manager', 'supervisor'];
  const scopedEmployee = endpoint.match(/(?:^|\/)(?:personal-data|absence-sheet|sheet_holidays)\/(\d+)\/?$/) || endpoint.match(/(?:^|\/)(\d+)\/(?:all-[^/]+|assets|kpi-months|meetings)\/?$/);
  const scopedIdentity = scopedEmployee ? { id: scopedEmployee[1] } : null;
  function node(value, context = false, envelope = false, inherited = null, applicant = false) {
    if (Array.isArray(value)) return value.map(v => node(v, context, envelope, inherited, applicant));
    if (!isObject(value)) return value;
    const flatEmployee = validId(value.employee_id ?? value.employeeId) && !isObject(value.employee) && hasName(value) && (value.id == null || String(value.id) === String(value.employee_id ?? value.employeeId) || value.employee_code != null || value.employeeCode != null) && !has(value, 'task_title') && !has(value, 'task_name');
    const codeOnlyEmployee = !isObject(value.employee) && (value.employee_code != null || value.employeeCode != null) && hasName(value) && !has(value, 'task_title') && !has(value, 'task_name');
    const isReportRow = !context && validId(value.employee_id ?? value.employeeId) && value.id != null && String(value.id) !== String(value.employee_id ?? value.employeeId) && nameKeys.some(k => k.startsWith('employee') && typeof value[k] === 'string');
    const employeeRecord = context || (!isReportRow && ((!hiringPath && isEmployeeShape(value)) || flatEmployee || codeOnlyEmployee));
    const employeeString = typeof value.employee === 'string' && validId(value.employee_id ?? value.employeeId);
    const id = applicant ? inherited?.id : explicitId(value) ?? (context && inherited?.id ? inherited.id : undefined) ?? (employeeRecord && (!codeOnlyEmployee || context || isEmployeeShape(value)) ? value.id : undefined) ?? inherited?.id;
    const identity = { id: validId(id) ? String(id) : null, code: applicant ? inherited?.code : (employeeRecord ? code(value) : value.employee_code ?? value.employeeCode ?? value.employee?.code) ?? inherited?.code };
    const namedField = nameKeys.filter(k => k.startsWith('employee')).some(k => typeof value[k] === 'string') || employeeString;
    const row = employeeRecord || ((validId(id) || value.employee_code != null || value.employeeCode != null || getEmployeePreferredName(value)) && namedField);
    const managerNameOnly = managerList && context && !applicant && (typeof value.formatted_name === 'string' || typeof value.applicant === 'string' || typeof value.display_name === 'string');
    const target = row && (hasName(value) || employeeParts(value) || isObject(value.applicant) || managerNameOnly || employeeString);
    const out = { ...value };
    for (const [key, child] of Object.entries(value)) {
      const wrapper = envelope && (envelopes.has(key) || (scopedIdentity && ['leaves','all_leaves','loans','all_loans','holidays','days_off','day_offs','remotely','remote_days','all_remote_days','overtimes','over_times','all_over_times','branch_transfers','all_branch_transfers','resignations','all_resignations','assets','meetings'].includes(key)));
      const childApplicant = key === 'applicant' && row;
      const relation = employeeRelations.has(key);
      // Keep report IDs distinct from employee IDs. Carry the employee's
      // identity into applicant only, whose own id belongs to another table.
      const childContext = relation || childApplicant || (wrapper && rootList) || (managerList && ['children', 'nodes'].includes(key));
      const relationId = value[`${key}_id`] ?? value[`${key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}Id`];
      const relationIdentity = relation && validId(relationId) ? { id: String(relationId), code: value[`${key}_code`] } : null;
      out[key] = node(child, childContext, wrapper, childApplicant || ['employee','employee_details','employeeDetails','employee_data','employeeData'].includes(key) ? identity : relationIdentity ?? (wrapper ? inherited : null), childApplicant);
    }
    // Flat relationship names (e.g. manager_id + manager_name) need their own
    // identity; never use the owning employee's name for a different person.
    for (const relation of relationNames) {
      const camel = relation.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
      const relationId = value[`${relation}_id`] ?? value[`${camel}Id`] ?? value[relation]?.employee_id ?? value[relation]?.id;
      const fields = [relation, `${relation}_name`, `${relation}_name_en`, `${relation}_name_ar`, `${relation}_full_name`, `${camel}Name`, `${camel}NameAr`, `${camel}NameEn`].filter(k => typeof value[k] === 'string' && value[k].trim());
      if (!validId(relationId) || !fields.length) continue;
      const ref = { id: String(relationId), code: value[`${relation}_code`] };
      const original = { employee_name: value[fields[0]], employee_id: ref.id, ...(value[`${relation}_preferred_name`] != null || value[`${camel}PreferredName`] != null ? { preferred_name: value[`${relation}_preferred_name`] ?? value[`${camel}PreferredName`] } : {}) };
      const resolved = visit(original, { ...original }, ref, { employeeRecord: false, applicant: false });
      for (const field of fields) out[field] = resolved.employee_name;
    }
    return target ? visit(value, out, identity, { employeeRecord, applicant }) : out;
  }
  return node(payload, rootList, true, scopedIdentity);
}

export function collectEmployeeNameReferences(payload, { path = '' } = {}) {
  const refs = new Map();
  walk(payload, path, (value, out, identity, { applicant }) => {
    if (!applicant && (identity.id || identity.code != null)) {
      const key = identity.id ? `id:${identity.id}` : `code:${identity.code}`;
      const parts = employeeParts(value);
      const previous = refs.get(key);
      if (!previous || parts?.preferred || (parts?.complete && !previous.complete)) refs.set(key, { ...identity, record: value, complete: !!parts?.complete });
    }
    return out;
  });
  return [...refs.values()];
}

export function normalizeEmployeeNames(payload, { path = '', directory = new Map() } = {}) {
  return walk(payload, path, (value, out, identity, { employeeRecord, applicant }) => {
    const direct = employeeParts(value);
    const byId = identity.id ? directory.get(identity.id) : undefined;
    const byCode = identity.code != null ? directory.get(`code:${identity.code}`) : undefined;
    const known = byId && (identity.code == null || code(byId) == null || String(identity.code) === String(code(byId))) ? byId : ((!identity.id || (!byId && String(byCode?.id ?? byCode?.employee_id) === identity.id)) ? byCode : undefined);
    const matchesCode = identity.code == null || !known || code(known) == null || String(identity.code) === String(code(known));
    const resolved = matchesCode ? employeeParts(known) : null;
    const preferred = direct?.preferred || resolved?.preferred || '';
    const short = preferred || getEmployeeNameFromParts(value) || getEmployeeNameFromParts(known) || direct?.short || resolved?.short || '';
    if (preferred && !getEmployeePreferredName(out)) out.preferred_name = preferred;
    if (!short) return out;
    // Keep actual name parts and legal full_name_ar intact for editing.
    // All employee display aliases agree, including older name-only tables.
    if (employeeRecord || applicant) {
      // Supply missing name parts from the verified employee record so direct
      // field consumers use the same name as display aliases. Never overwrite
      // existing actual name fields.
      if (resolved && !direct?.complete) {
        const fill = record => {
          const suffix = resolved.suffix || '';
          const fields = { preferred_name: resolved.preferred || null, [`first_name${suffix}`]: resolved.first, [`middle_name${suffix}`]: resolved.middle, [`last_name${suffix}`]: resolved.last };
          return { ...Object.fromEntries(Object.entries(fields).filter(([k, v]) => v !== undefined && !has(record, k))), ...record };
        };
        if (isObject(out.applicant)) out.applicant = fill(out.applicant);
        else if (!isObject(out.employee)) Object.assign(out, fill(out));
      }
      out.display_name = short;
      out.name = short;
      if (typeof value.full_name === 'string' && value.full_name !== short && !has(value, 'legal_full_name')) out.legal_full_name = value.full_name;
      out.full_name = short;
      if (isObject(out.applicant)) out.applicant = { ...out.applicant, ...(typeof value.applicant?.full_name === 'string' && value.applicant.full_name !== short ? { legal_full_name: value.applicant.legal_full_name ?? value.applicant.full_name } : {}), ...(preferred && !getEmployeePreferredName(out.applicant) ? { preferred_name: preferred } : {}), display_name: short, name: short, full_name: short };
    }
    if (typeof value.employee === 'string' && validId(value.employee_id ?? value.employeeId)) out.employee = short;
    if (employeeRecord && typeof value.applicant === 'string') out.applicant = short;
    for (const k of nameKeys) {
      if (typeof value[k] !== 'string') continue;
      if (!employeeRecord && !applicant && !k.startsWith('employee')) continue;
      out[k] = ['formatted_name', 'formattedName'].includes(k) && /^\s*\d+\s*-/.test(value[k]) ? `${value[k].match(/^\s*\d+\s*-/)[0]} ${short}` : short;
    }
    return out;
  });
}
