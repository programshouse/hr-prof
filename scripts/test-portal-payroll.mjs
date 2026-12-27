import assert from 'node:assert/strict';
import { getPayrollPeriod, unwrapPortalPayrollSheet, getPortalPayrollSummary } from '../src/features/employees/utils/portalPayroll.js';

assert.deepEqual(getPayrollPeriod({ year: '2026', month: '12' }), { year: 2026, month: 12 });
for (const row of [{}, { year: 2026, month: 0 }, { year: 2026, month: 13 }, { year: 2026, month: 1.5 }]) {
  assert.equal(getPayrollPeriod(row), null);
}
const period = { employeeId: 243, year: 2026, month: 12 };
const sample = {
  employee: { id: 243, commission_percentage: 0, annualIncreaseDate: '2027-08-01' },
  header: { year: 2026, month: 12, total_positive: 10925, total_deductions: 364.21, net_salary: '10561 EGP', manual_bonus: 0, manual_deduction: 0 },
  basic_salary: '9500 EGP',
  kpi: { target: 1500, payout: 1425, achieved_percent_human: '95%' },
  rates: { daily_rate: 316.67, hourly_rate: 35.19 },
  additions_breakdown: { overtime_payout: 0, rewards_total: 0, commission_total: 0, allowances_total: 0 },
  deductions_breakdown: { absence_deduction: 0, late_deduction: 364.21, insurance: 0, penalties_total: 0, loan_installments: 0 },
  sick_deduction: 0,
  absence_attendance: { Holidays: { used_days_in_month: 2, remaining_days_end_of_month: 1 } },
  attendance_details: { absent_days_without_request_or_rejected: 0, leave_balance_start_date: '2026-02-13', leave_balance_end_date: '2027-08-13' },
};
const sheet = unwrapPortalPayrollSheet({ status: true, data: sample }, period);
assert.deepEqual(sheet, sample);
assert.deepEqual(unwrapPortalPayrollSheet({ status: true, data: { status: true, data: sample } }, period), sample);
assert.equal(unwrapPortalPayrollSheet({ status: true, data: null }, period), null);
assert.throws(() => unwrapPortalPayrollSheet({ status: false }, period));
assert.throws(() => unwrapPortalPayrollSheet({ status: true, data: { status: false } }, period));
assert.throws(() => unwrapPortalPayrollSheet({ data: { ...sample, employee: { id: 244 } } }, period));
assert.throws(() => unwrapPortalPayrollSheet({ data: { ...sample, header: { year: 2026, month: 11 } } }, period));
const v = getPortalPayrollSummary(sheet);
assert.equal(v.basicSalary, '9500 EGP');
assert.equal(v.dailyRate, 316.67);
assert.equal(v.hourlyRate, 35.19);
assert.equal(v.kpi, 1425);
assert.equal(v.kpiPercent, '95%');
assert.equal(v.totalPositive, 10925);
assert.equal(v.totalDeductions, 364.21);
assert.equal(v.totalSalary, '10561 EGP');
assert.equal(v.manualBonus, 0);
assert.equal(v.commissionPercent, 0);
assert.equal(v.absentWithRequest, 2);
assert.equal(v.daysOffRemaining, 1);
assert.equal(v.absentDaysWithoutRequest, 0);
assert.equal(v.leaveBalanceStartDate, '2026-02-13');
assert.equal(v.annualIncreaseDate, '2027-08-01');
assert.equal(getPortalPayrollSummary({}).basicSalary, undefined);
assert.equal(getPortalPayrollSummary({ basic_salary: 0, header: { basic_salary: 100 } }).basicSalary, 0);
console.log('Portal payroll period, response envelope, ownership, zero and breakdown checks passed.');
