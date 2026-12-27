// Employee-portal salary details: the sheet is authoritative for the selected month.
export function getPayrollPeriod(row) {
  const year = Number(row?.year);
  const month = Number(row?.month);
  if (!Number.isInteger(year) || year < 2000 || year > 2100 ||
      !Number.isInteger(month) || month < 1 || month > 12) return null;
  return { year, month };
}

const isRecord = (value) => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const first = (...values) => values.find((value) => value !== null && value !== undefined && value !== '');

// Explicit lock flags can be supplied by the history row, the sheet or its
// envelope. A false flag always wins; an absent flag is not an unlocked flag.
export function getPortalPayrollLockState(...records) {
  const values = records.flatMap((record) => [
    record?.is_locked, record?.header?.is_locked, record?.month_lock?.is_locked,
  ]);
  const states = values.map((value) => {
    if (value === true || value === 1 || value === '1' || value === 'true') return true;
    if (value === false || value === 0 || value === '0' || value === 'false') return false;
    return undefined;
  });
  if (states.includes(false)) return false;
  if (states.includes(true)) return true;
  return undefined;
}

// Keep exactly one query per period, even if duplicate rows are returned.
// Explicitly unlocked rows do not need a sheet request for the history table.
export function getPortalSalaryHistoryPeriods(rows) {
  const periods = new Map();
  for (const row of rows) {
    const period = getPayrollPeriod(row);
    if (!period) continue;
    const key = `${period.year}-${period.month}`;
    const shouldFetch = getPortalPayrollLockState(row) !== false;
    periods.set(key, {
      ...period,
      shouldFetch: shouldFetch || Boolean(periods.get(key)?.shouldFetch),
    });
  }
  return Array.from(periods.values());
}

// The backend's final net amount is header.net_salary (not internal_net_salary,
// total_salary or a frontend calculation). Older sheets may expose net_salary
// at the root. Explicitly unlocked rows stay hidden even if data is cached.
// When no lock flag is provided, a successful protected sheet response is
// treated as available; a 403 response is represented by null.
export function getFinalPortalNetSalary(sheet, row) {
  if (!sheet || getPortalPayrollLockState(row, sheet) === false) return null;
  const raw = first(sheet.header?.net_salary, sheet.net_salary);
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^([+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)(?:\s+[A-Za-z]{3})?$/);
  if (!match) return null;
  const amount = Number(match[1].replaceAll(',', ''));
  return Number.isFinite(amount) ? amount : null;
}

// Both the history and View modal use this same key and query, so opening
// details while the history is fetching shares the request. Keep successful
// locked snapshots fresh while the page is open; release private data once
// the last observer leaves. The unavailable state can be refreshed on a
// later visit to the modal after 30 seconds.
export function getPortalPayrollSheetQuery({ employeeId, year, month }, getSheet) {
  return {
    queryKey: ['portalSalaryPayrollSheet', String(employeeId), year, month],
    queryFn: async ({ signal }) => {
      try {
        return unwrapPortalPayrollSheet(
          await getSheet(year, month, signal),
          { employeeId, year, month }
        );
      } catch (error) {
        // The employee endpoint intentionally forbids unreleased months.
        // Do not retry the request or display an error toast for this case.
        if (error?.response?.status === 403) return null;
        throw error;
      }
    },
    retry: false,
    gcTime: 0,
    staleTime: (query) => query.state.data &&
      getPortalPayrollLockState(query.state.data) !== false ? Infinity : 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
}

export function unwrapPortalPayrollSheet(response, { employeeId, year, month }) {
  // The existing HR endpoint uses { status, message, data }; support the same
  // envelope (including a nested service envelope) and a direct sheet response.
  if (response?.status === false) throw new Error('Payroll request failed');
  let sheet = response?.data ?? response;
  if (sheet?.status === false) throw new Error('Payroll request failed');
  if (isRecord(sheet?.data) && !sheet.header && !sheet.additions_breakdown && !sheet.rates) {
    sheet = sheet.data;
  }
  if (sheet?.status === false) throw new Error('Payroll request failed');
  if (!isRecord(sheet) || !['header', 'basic_salary', 'net_salary', 'total_salary', 'rates',
      'additions_breakdown', 'deductions_breakdown'].some((key) => sheet[key] != null)) {
    return null;
  }
  // Defensive check if the backend includes identity/period metadata. Never
  // render a mismatched sheet; the authenticated API itself enforces ownership.
  const returnedId = first(sheet.employee?.id, sheet.employee?.employee_id, sheet.employee_id);
  const returnedYear = first(sheet.header?.year, sheet.year, sheet.employee?.year);
  const returnedMonth = first(sheet.header?.month, sheet.month, sheet.employee?.month);
  if ((returnedId != null && String(returnedId) !== String(employeeId)) ||
      (returnedYear != null && Number(returnedYear) !== year) ||
      (returnedMonth != null && Number(returnedMonth) !== month)) {
    throw new Error('Payroll sheet does not match the requested employee or period');
  }
  const lockState = getPortalPayrollLockState(response, response?.data, sheet);
  return lockState === undefined ? sheet : { ...sheet, is_locked: lockState };
}

export function getPortalPayrollSummary(sheet) {
  const h = sheet.header ?? {};
  const e = sheet.employee ?? {};
  const k = isRecord(sheet.kpi) ? sheet.kpi : {};
  const a = sheet.additions_breakdown ?? {};
  const d = sheet.deductions_breakdown ?? {};
  const rates = sheet.rates ?? {};
  const absence = sheet.absence_attendance ?? {};
  const holidays = absence.Holidays ?? absence.holidays ?? {};
  const attendance = sheet.attendance_details ?? {};
  return {
    basicSalary: first(sheet.basic_salary, h.basic_salary),
    basicKpi: first(k.target, sheet.kpi_target),
    dailyRate: first(rates.daily_rate, sheet.daily_rate),
    hourlyRate: first(rates.hourly_rate, sheet.hourly_rate),
    kpi: first(k.payout, sheet.kpi_payout, h.kpi_payout, a.kpi_payout),
    kpiPercent: first(k.achieved_percent_human, sheet.kpi_achieved_percent_human,
      h.kpi_achieved_percent_human, k.achieved_percent, sheet.kpi_achieved_percent,
      sheet.kpi_percentage, sheet.kpi_percent, sheet.kpiPercentage, k.percentage),
    manualBonus: first(h.manual_bonus, sheet.manual_bonus, a.manual_bonus),
    overtime: a.overtime_payout,
    rewards: first(a.rewards_total, h.total_rewards),
    commission: a.commission_total,
    commissionPercent: first(e.commission_percentage, sheet.commission_percentage),
    allowances: a.allowances_total,
    freelanceTasks: a.freelance_tasks_total,
    leaveCashouts: a.leave_cashouts_total,
    workedHours: first(attendance.worked_hours, sheet.worked_hours),
    requiredHours: first(attendance.required_monthly_hours, e.monthly_hours_required,
      sheet.required_monthly_hours, sheet.monthly_hours_required, h.required_monthly_hours),
    totalPositive: first(h.total_positive, sheet.total_positive),
    absenceDeduction: d.absence_deduction,
    insurance: d.insurance,
    manualDeduction: first(h.manual_deduction, sheet.manual_deduction, d.manual_deduction),
    lateDeduction: d.late_deduction,
    penalties: d.penalties_total,
    loanInstallments: d.loan_installments,
    sickDeduction: first(sheet.sick_deduction, d.sick_deduction),
    totalDeductions: first(h.total_deductions, sheet.total_deductions),
    absentWithRequest: holidays.used_days_in_month,
    absentDaysWithoutRequest: first(attendance.absent_days_without_request_or_rejected,
      attendance.absent_days_without_request, sheet.absent_days_without_request_or_rejected),
    leaveBalanceStartDate: first(attendance.leave_balance_start_date, sheet.leave_balance_start_date),
    leaveBalanceEndDate: first(attendance.leave_balance_end_date, sheet.leave_balance_end_date),
    annualIncreaseDate: first(h.annualIncreaseDate, e.annualIncreaseDate, sheet.annualIncreaseDate,
      h.annual_increase_date, e.annual_increase_date, sheet.annual_increase_date),
    daysOffRemaining: first(holidays.remaining_days_end_of_month, absence.days_off_remaining,
      sheet.days_off_remaining),
    totalSalary: first(h.net_salary, sheet.net_salary, h.internal_net_salary, sheet.total_salary),
    currency: first(h.currency, sheet.currency, e.currency),
  };
}
