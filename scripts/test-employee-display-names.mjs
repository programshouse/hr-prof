import assert from 'node:assert/strict';
import { collectEmployeeNameReferences, normalizeEmployeeNames, employeeParts } from '../src/lib/utils/normalizeEmployeeNames.js';
import { resolveEmployeeDisplayName, getEmployeeNameFromParts } from '../src/lib/utils/employeeDisplayName.js';

const profile = { id: 229, code: '236', applicant: { id: 902, first_name: 'Mahmoud', middle_name: 'Ahmed', last_name: 'Elagamey', preferred_name: 'Mahmoud Ahmed', full_name_ar: 'الاسم القانوني' } };
const directory = new Map([['229', profile], ['code:236', profile]]);
const insured = { status: true, data: [{ id: 229, code: '236', name: 'Mahmoud Elagamey', insurance_percentage: 11, insurance_start_date: null }] };
assert.deepEqual(collectEmployeeNameReferences(insured, { path: '/insured-employees' }).map(x => x.id), ['229']);
const insurance = normalizeEmployeeNames(insured, { path: '/insured-employees', directory });
assert.equal(insurance.data[0].name, 'Mahmoud Ahmed');
assert.equal(insurance.data[0].insurance_start_date, null);
assert.equal(insured.data[0].name, 'Mahmoud Elagamey');
const employeeList = { data: { data: [{ id: 229, code: '236', full_name: 'Mahmoud Elagamey' }], last_page: 2 } };
assert.equal(normalizeEmployeeNames(employeeList, { path: '/employees', directory }).data.data[0].full_name, 'Mahmoud Ahmed');
const loan = { data: [{ id: 500, employee_id: 229, employee: { id: 229, code: '236', applicant: { id: 902, first_name: 'Mahmoud', last_name: 'Elagamey', full_name: 'Mahmoud Elagamey', full_name_ar: 'الاسم القانوني' } }, employee_name: 'Mahmoud Elagamey', amount: 500, status: 'pending' }] };
const result = normalizeEmployeeNames(loan, { path: '/loans', directory }).data[0];
assert.equal(result.id, 500);
assert.equal(result.employee_name, 'Mahmoud Ahmed');
assert.equal(result.employee.name, 'Mahmoud Ahmed');
assert.equal(result.employee.applicant.full_name, 'Mahmoud Ahmed');
assert.equal(resolveEmployeeDisplayName(result.employee.applicant), 'Mahmoud Ahmed');
assert.equal(getEmployeeNameFromParts(result.employee.applicant), 'Mahmoud Ahmed');
assert.equal(result.employee.applicant.last_name, 'Elagamey');
assert.equal(result.employee.applicant.full_name_ar, 'الاسم القانوني');
assert.equal(collectEmployeeNameReferences(loan, { path: '/loans' }).length, 1);
assert.equal(employeeParts({ first_name: 'Omar', last_name: 'Khaled' }).complete, false);
assert.equal(employeeParts({ first_name: 'Omar', middle_name: null, last_name: 'Khaled' }).complete, false);
assert.equal(normalizeEmployeeNames({ data: [{ id: 240, first_name: 'Omar', middle_name: '  ', last_name: 'Khaled', name: 'old' }] }, { path: '/employees' }).data[0].name, 'Omar Khaled');
assert.equal(normalizeEmployeeNames({ data: [{ id: 240, first_name: 'Omar', middle_name: 'Ali', last_name: 'Khaled', name: 'old' }] }, { path: '/employees' }).data[0].name, 'Omar Khaled');
assert.equal(normalizeEmployeeNames({ data: [{ id: 8, employee_id: 229, employee_name: 'Mahmoud Elagamey', task_title: 'Project A', name: 'Project A' }] }, { path: '/tasks', directory }).data[0].name, 'Project A');
assert.equal(normalizeEmployeeNames({ data: [{ id: 8, employee_id: 229, employee_name: 'Mahmoud Elagamey', task_title: 'Project A', name: 'Project A' }] }, { path: '/tasks', directory }).data[0].employee_name, 'Mahmoud Ahmed');
assert.equal(normalizeEmployeeNames({ data: [{ employee_code: '236', employee_name: 'Mahmoud Elagamey' }] }, { path: '/kpi-report', directory }).data[0].employee_name, 'Mahmoud Ahmed');
assert.equal(normalizeEmployeeNames({ data: [{ id: 229, code: '236', name: 'Accounting' }] }, { path: '/departments', directory }).data[0].name, 'Accounting');
assert.equal(normalizeEmployeeNames({ data: [{ id: 229, code: '236', name: 'Mahmoud Elagamey' }] }, { path: '/insured-employees' }).data[0].name, 'Mahmoud Elagamey');
assert.equal(normalizeEmployeeNames({ data: [{ id: 229, code: 'wrong', name: 'Other Employee' }] }, { path: '/insured-employees', directory }).data[0].name, 'Other Employee');
console.log('Employee display name regression tests passed.');

// Salaries endpoint returns plain id/code/name rows without name parts.
const salaryTable = { data: [{ id: 229, code: '236', name: 'Mahmoud Elagamey', net_salary: 5000, salary_details: [{ id: 18, department_name: 'Programs', amount: 5000 }] }], meta: { total: 1 } };
const salaryPath = '/salaries-employee-table?year=2026&month=12&page=1';
assert.deepEqual(collectEmployeeNameReferences(salaryTable, { path: salaryPath }).map(x => x.id), ['229']);
const salaryResult = normalizeEmployeeNames(salaryTable, { path: salaryPath, directory });
assert.equal(salaryResult.data[0].name, 'Mahmoud Ahmed');
assert.equal(resolveEmployeeDisplayName(salaryResult.data[0]), 'Mahmoud Ahmed');
assert.equal(salaryResult.data[0].net_salary, 5000);
assert.deepEqual(salaryResult.data[0].salary_details, salaryTable.data[0].salary_details);
assert.deepEqual(salaryResult.meta, salaryTable.meta);
assert.equal(normalizeEmployeeNames({ data: [{ id: 240, code: '240', first_name: 'Omar', middle_name: null, last_name: 'Khaled', name: 'old' }] }, { path: salaryPath }).data[0].name, 'Omar Khaled');
console.log('Salaries table display name tests passed.');

// Settings > Agents (Managers): flat and nested applicant names from head-managers.
const managerPath = '/head-managers';
const managerPayload = { data: [{ id: 229, code: '236', name: 'Mahmoud Elagamey', position: { id: 229, name: 'Department Manager' }, department: { id: 229, name: 'Research' } }] };
assert.deepEqual(collectEmployeeNameReferences(managerPayload, { path: managerPath }).map(x => x.id), ['229']);
const managerRow = normalizeEmployeeNames(managerPayload, { path: managerPath, directory }).data[0];
assert.equal(resolveEmployeeDisplayName(managerRow), 'Mahmoud Ahmed');
assert.equal(managerRow.code, '236');
assert.deepEqual(managerRow.position, managerPayload.data[0].position);
assert.deepEqual(managerRow.department, managerPayload.data[0].department);
const nestedManager = { data: [{ id: 229, code: '236', applicant: { id: 902, first_name: 'Mahmoud', last_name: 'Elagamey' } }] };
assert.deepEqual(collectEmployeeNameReferences(nestedManager, { path: managerPath }).map(x => x.id), ['229']);
assert.equal(resolveEmployeeDisplayName(normalizeEmployeeNames(nestedManager, { path: managerPath, directory }).data[0]), 'Mahmoud Ahmed');
assert.equal(resolveEmployeeDisplayName(normalizeEmployeeNames({ data: [{ id: 229, code: '236', applicant: { first_name: 'Mahmoud', middle_name: 'Hassan', last_name: 'Elagamey', preferred_name: 'Mahmoud Hassan' } }] }, { path: managerPath }).data[0]), 'Mahmoud Hassan');
assert.equal(resolveEmployeeDisplayName(normalizeEmployeeNames({ data: [{ id: 240, first_name: 'Omar', middle_name: null, last_name: 'Khaled' }] }, { path: managerPath }).data[0]), 'Omar Khaled');
assert.equal(resolveEmployeeDisplayName(normalizeEmployeeNames({ data: [{ id: 229, code: '236', formatted_name: '236 - Mahmoud Elagamey' }] }, { path: managerPath, directory }).data[0]), 'Mahmoud Ahmed');
console.log('Agents (Managers) display name tests passed.');

// Explicit null and blank names must not block an authorized lookup.
for (const preferred_name of [null, '', '  ']) {
  const row = { id: 229, code: '236', applicant: { first_name: 'Mahmoud', last_name: 'Elagamey', preferred_name } };
  assert.equal(employeeParts(row).complete, false);
  const normalized = normalizeEmployeeNames({data: [row]}, {path:'/employees', directory}).data[0];
  assert.equal(resolveEmployeeDisplayName(normalized), 'Mahmoud Ahmed');
  assert.equal(resolveEmployeeDisplayName(normalized, {preferArabic: true}), 'Mahmoud Ahmed');
  assert.equal(normalized.applicant.first_name, 'Mahmoud');
  assert.equal(normalized.applicant.last_name, 'Elagamey');
}
assert.equal(resolveEmployeeDisplayName({first_name:'Omar', middle_name:'Ali', last_name:'Khaled', display_name:'Old Name'}), 'Omar Khaled');
assert.equal(resolveEmployeeDisplayName({preferredName:'  New Name  ', full_name:'Legal Name'}, {preferArabic:true}), 'New Name');
assert.equal(normalizeEmployeeNames({data:[{id:999,code:'236',name:'Different Employee'}]}, {path:'/employees',directory}).data[0].name,'Different Employee');
console.log('Preferred-name null/blank, Arabic, identity and fallback checks passed.');
