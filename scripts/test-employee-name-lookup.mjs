// Exercise the actual interceptor against a mock backend without installing axios.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const urls = {
  names: new URL('../src/lib/utils/normalizeEmployeeNames.js', import.meta.url).href,
  rows: new URL('../src/utils/extractListRows.js', import.meta.url).href,
};
let responseHandler;
const calls = [];
let savedPreferredName = 'Mahmoud Ahmed';
const mock = {
  create: () => ({ interceptors: { request: { use() {} }, response: { use(fn) { responseHandler = fn; } } } }),
  async get(path) {
    calls.push(path);
    if (path === '/list') return { data: { employees: [{ id: 229, code: '236', name: 'Mahmoud Elagamey', preferred_name: null }] } };
    if (path === '/personal-data/229') return { data: { data: { employee: { id: 229, code: '236', applicant: { id: 902, first_name: 'Mahmoud', middle_name: 'Ahmed', last_name: 'Elagamey', preferred_name: null } } } } };
    if (path === '/employees/229') return {data:{data:{id:229,code:'236',applicant:{first_name:'Mahmoud',last_name:'Elagamey',preferred_name:savedPreferredName}}}};
    throw new Error('Not available');
  },
};
globalThis.__mockEmployeeAxios = mock;
globalThis.localStorage = { getItem: () => 'test-token' };
const source = (await readFile(new URL('../src/services/http/axiosClient.js', import.meta.url), 'utf8'))
  .replace("import axios from 'axios';", 'const axios = globalThis.__mockEmployeeAxios;')
  .replace("import { useAuthStore } from '../auth/auth.store';", 'const useAuthStore = { getState: () => ({}) };')
  .replace("import i18n from '@/i18n';", "const i18n = { language: 'en' };")
  .replace("'@/lib/utils/normalizeEmployeeNames'", JSON.stringify(urls.names))
  .replace("'@/utils/extractListRows'", JSON.stringify(urls.rows))
  .replace('import.meta.env.VITE_API_URL', "'https://example.invalid/api'");
await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const makeResponse = (url, data) => ({ config: { url, method: 'get', baseURL: 'https://example.invalid/api' }, data });
const managers = await responseHandler(makeResponse('/head-managers', { data: [{ id: 229, code: '236', applicant: { id: 902, first_name: 'Mahmoud', last_name: 'Elagamey' }, position: { name: 'Department Manager' } }] }));
assert.equal(managers.data.data[0].display_name, 'Mahmoud Ahmed');
assert.equal(managers.data.data[0].applicant.display_name, 'Mahmoud Ahmed');
assert.equal(managers.data.data[0].position.name, 'Department Manager');
assert.deepEqual(calls, ['/list', '/personal-data/229', '/employees/229']);
const salary = await responseHandler(makeResponse('/salaries-employee-table?year=2026&month=12', { data: [{ id: 229, code: '236', name: 'Mahmoud Elagamey', net_salary: 5000 }] }));
assert.equal(salary.data.data[0].name, 'Mahmoud Ahmed');
assert.equal(salary.data.data[0].net_salary, 5000);
assert.deepEqual(calls, ['/list', '/personal-data/229', '/employees/229']);
const insurance = await responseHandler(makeResponse('/insured-employees', { data: [{ id: 229, code: '236', name: 'Mahmoud Elagamey', insurance_start_date: null }] }));
assert.equal(insurance.data.data[0].name, 'Mahmoud Ahmed');
assert.deepEqual(calls, ['/list', '/personal-data/229', '/employees/229']);
const payroll = await responseHandler(makeResponse('/salary/summary', { data: [{ employee_id: 229, employee_name: 'Mahmoud Elagamey' }] }));
assert.equal(payroll.data.data[0].employee_name, 'Mahmoud Ahmed');
assert.deepEqual(calls, ['/list', '/personal-data/229', '/employees/229']); // cache reused
const inaccessible = await responseHandler(makeResponse('/insured-employees', { data: [{ id: 999, code: '999', name: 'Unknown Person' }] }));
assert.equal(inaccessible.data.data[0].name, 'Unknown Person');
assert.deepEqual(calls.slice(-2), ['/personal-data/999','/employees/999']);
console.log('Mock API lookup, cache, and missing-permission fallback tests passed.');

// An employee update must discard the cached directory and resolve the new value.
savedPreferredName = 'New Preferred';
await responseHandler({config:{url:'/personal-data/229',method:'patch',baseURL:'https://example.invalid/api'},data:{status:true}});
const updated = await responseHandler(makeResponse('/insured-employees',{data:[{id:229,code:'236',name:'Mahmoud Elagamey',preferred_name:null}]}));
assert.equal(updated.data.data[0].name,'New Preferred');
console.log('Name cache invalidation after employee update passed.');
