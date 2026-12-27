import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Wallet } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { salariesApi } from '@/features/salaries/api/salariesApi';
import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import { formatValueWithUnitSuffix } from '@/utils/durationLabels';
import { getPortalPayrollSummary, getPortalPayrollSheetQuery } from '../../utils/portalPayroll';

const prefix = 'salaries.salaryCalculationModal';
const portalPrefix = 'employees.profile.details.salary';
const missing = '—';
const hasValue = (value) =>
  (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'string' && Boolean(value.trim()));

function display(value, decimals) {
  if (!hasValue(value)) return missing;
  // Preserve API-provided currency strings rather than assuming all salaries are EGP.
  if (typeof value === 'string' && !/^-?[\d,.]+$/.test(value.trim())) return value;
  const number = Number(String(value).replaceAll(',', ''));
  if (!Number.isFinite(number)) return missing;
  return number.toLocaleString('en-US', {
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: decimals ?? 2,
  });
}

function withPercent(value, percent) {
  if (!hasValue(value)) return missing;
  if (!hasValue(percent)) return display(value);
  const text = String(percent).trim();
  return `${display(value)} (${text.endsWith('%') ? text : `${display(percent)}%`})`;
}

function labelValue(value, arabic) {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  return value.display_name ||
    (arabic ? value.name_ar || value.title_ar : value.name_en || value.title_en) ||
    value.name || value.title || value.label || value.name_en || value.name_ar ||
    value.title_en || value.title_ar || value.branch_name || value.department_name ||
    value.position_name || '';
}

function SalaryLine({ label, value, tone = 'neutral' }) {
  const color = tone === 'positive' ? 'text-emerald-600' :
    tone === 'negative' ? 'text-red-600' : 'text-slate-900';
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-b border-slate-200/80 px-1 py-2 text-sm">
      <span className="min-w-0 text-slate-600">{label}</span>
      <bdi className={`shrink-0 text-end font-semibold tabular-nums ${color}`}>{value}</bdi>
    </div>
  );
}

function SalaryBreakdown({ sheet, profile }) {
  const { t, i18n } = useTranslation();
  const arabic = i18n.language?.toLowerCase().startsWith('ar');
  const v = getPortalPayrollSummary(sheet);
  const label = (key) => t(`${prefix}.items.${key}`);
  const day = (count) => hasValue(count) ? formatValueWithUnitSuffix(t, count, 'day') : missing;
  const hour = (count) => hasValue(count) ? formatValueWithUnitSuffix(t, count, 'hour') : missing;
  const employee = sheet.employee || {};
  const name = resolveEmployeeDisplayName(employee, { preferArabic: arabic }) ||
    resolveEmployeeDisplayName(profile, { preferArabic: arabic });
  const code = employee.code ?? employee.employee_code ?? profile?.code;
  const info = ['position', 'department', 'shift', 'branch'].map((key) => ({
    label: t(`tables.headers.${key}`),
    value: labelValue(employee[key], arabic) || labelValue(employee[`${key}_name`], arabic) ||
      labelValue(profile?.[key], arabic) || labelValue(profile?.[`${key}_name`], arabic),
  })).filter((item) => item.value);
  const withCurrency = (value) => {
    const text = display(value);
    if (text === missing || !hasValue(v.currency) ||
      (typeof value === 'string' && !/^-?[\d,.]+$/.test(value.trim()))) return text;
    return `${text} ${v.currency}`;
  };
  const metrics = [
    ['basicSalary', withCurrency(v.basicSalary)], ['basicKpi', display(v.basicKpi)],
    ['dailyRate', display(v.dailyRate, 2)], ['hourlyRate', display(v.hourlyRate, 2)],
  ];
  const pairs = [
    [['basicSalary', withCurrency(v.basicSalary)], ['absenceDeduction', display(v.absenceDeduction)]],
    [['kpi', withPercent(v.kpi, v.kpiPercent)], ['insurance', display(v.insurance)]],
    [['manualBonus', display(v.manualBonus)], ['manualDeduction', display(v.manualDeduction)]],
    [['overtime', display(v.overtime)], ['lateDeduction', display(v.lateDeduction)]],
    [['rewards', display(v.rewards)], ['penalties', display(v.penalties)]],
    [['commission', withPercent(v.commission, v.commissionPercent)], ['loanInstallments', display(v.loanInstallments)]],
    [['allowances', display(v.allowances)], ['sickDeduction', display(v.sickDeduction)]],
  ];
  if (hasValue(v.freelanceTasks) && Number(v.freelanceTasks) !== 0) {
    pairs.push([['freelanceTasks', display(v.freelanceTasks)], null]);
  }
  if (hasValue(v.leaveCashouts) && Number(v.leaveCashouts) !== 0) {
    pairs.push([['leaveCashouts', display(v.leaveCashouts)], null]);
  }
  pairs.push([['totalPositive', display(v.totalPositive)], ['totalDeductions', display(v.totalDeductions)]]);
  const facts = [
    [t(`${portalPrefix}.absentWithRequest`), day(v.absentWithRequest)],
    [label('absentDaysWithoutRequest'), day(v.absentDaysWithoutRequest)],
    [label('leaveBalanceStartDate'), display(v.leaveBalanceStartDate)],
    [label('leaveBalanceEndDate'), display(v.leaveBalanceEndDate)],
    [label('annualIncreaseDate'), display(v.annualIncreaseDate)],
    [label('daysOffRemaining'), day(v.daysOffRemaining)],
  ];
  if (hasValue(v.requiredHours) || hasValue(v.workedHours)) {
    facts.push([label('requiredHours'), hour(v.requiredHours)], [label('workedHours'), hour(v.workedHours)]);
  }

  return (
    <div className="space-y-2.5">
      {name && (
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-600">
            {name.charAt(0).toUpperCase()}
          </div>
          <span className="font-semibold text-slate-900">{name}</span>
          {hasValue(code) && <bdi className="text-sm font-medium text-slate-500">{code}</bdi>}
        </div>
      )}
      {info.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-slate-200 px-3 py-2.5 text-xs">
          {info.map((item) => (
            <span key={item.label} className="text-slate-500">
              {item.label}: <strong className="text-slate-800">{item.value}</strong>
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {metrics.map(([key, value]) => (
          <div key={key} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-4 text-center">
            <div className="text-xs font-medium text-slate-500">{label(key)}</div>
            <bdi className="mt-1 block text-base font-bold text-slate-900 tabular-nums">{value}</bdi>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
        {/* Column-major order on mobile; paired rows stay aligned on desktop. */}
        <div className="md:contents">
          {pairs.map(([positive], i) => (
            <div key={positive[0]} className="md:col-start-1" style={{ gridRow: i + 1 }}>
              <SalaryLine label={positive[0] === 'leaveCashouts' ? t(`${portalPrefix}.leaveCashouts`) : label(positive[0])}
                value={positive[1]} tone="positive" />
            </div>
          ))}
        </div>
        <div className="md:contents">
          {pairs.map(([, negative], i) => negative && (
            <div key={negative[0]} className="md:col-start-2" style={{ gridRow: i + 1 }}>
              <SalaryLine label={label(negative[0])} value={negative[1]} tone="negative" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-x-6 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 md:grid-cols-2">
        {facts.map(([key, value]) => <SalaryLine key={key} label={key} value={value} />)}
      </div>
      <div className="flex items-center gap-3 rounded-lg bg-[#efeffb] px-4 py-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white"><Wallet className="size-5" /></div>
        <div>
          <p className="text-sm font-semibold text-primary">{t(`${prefix}.totalSalary`)}</p>
          <bdi className="text-lg font-bold text-slate-900 tabular-nums">{withCurrency(v.totalSalary)}</bdi>
        </div>
      </div>
    </div>
  );
}

export default function EmployeeSalaryDetailsModal({ employeeId, period, profile, onClose }) {
  const { t, i18n } = useTranslation();
  const arabic = i18n.language?.toLowerCase().startsWith('ar');
  const { year, month } = period;
  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    ...getPortalPayrollSheetQuery(
      { employeeId, year, month },
      salariesApi.getPortalPayrollSheet
    ),
  });
  const periodLabel = new Intl.DateTimeFormat(arabic ? 'ar-EG' : 'en-US', {
    month: 'long', year: 'numeric',
  }).format(new Date(year, month - 1, 1));

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent dir={arabic ? 'rtl' : 'ltr'} className="w-[calc(100%-24px)] max-w-[1650px] sm:max-w-[1650px] gap-3 bg-white p-4 md:p-5">
        <DialogHeader className="pe-8">
          <DialogTitle>{t(`${prefix}.title`)}</DialogTitle>
          <DialogDescription>{periodLabel}</DialogDescription>
        </DialogHeader>
        {isPending ? (
          <div className="space-y-3" role="status" aria-label={t('common.loading')}>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}
            </div>
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}
          </div>
        ) : isError ? (
          <div role="alert" className="space-y-3 rounded-lg border border-slate-200 p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              {error?.response?.status === 404 ? t(`${prefix}.noSalaryDataAvailable`) :
                t(`${portalPrefix}.detailsLoadError`)}
            </p>
            <Button type="button" variant="outline" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? t('common.loading') : t('common.retry')}
            </Button>
          </div>
        ) : data ? (
          <SalaryBreakdown sheet={data} profile={profile} />
        ) : (
          <p className="py-10 text-center text-sm text-slate-500">{t(`${prefix}.noSalaryDataAvailable`)}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
