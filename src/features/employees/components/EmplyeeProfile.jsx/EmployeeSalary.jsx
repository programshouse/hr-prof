// EmployeeSalary.jsx
import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/services/auth/auth.store';
import { salariesApi } from '@/features/salaries/api/salariesApi';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getPayrollPeriod,
  getPortalPayrollLockState,
  getPortalSalaryHistoryPeriods,
  getPortalPayrollSheetQuery,
  getFinalPortalNetSalary,
} from '../../utils/portalPayroll';
import EmployeeSalaryDetailsModal from './EmployeeSalaryDetailsModal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useTranslation } from 'react-i18next';

function formatMonth(month) {
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  return monthNames[month - 1] || month;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function EmployeeSalary({ employeeId, salaryData, profile, isLoading = false }) {
  const { t, i18n } = useTranslation();
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const ownId = useAuthStore((state) => state.user?.id ?? state.user?.employee_id);
  const isEmployeePortal = useAuthStore((state) =>
    state.role === 'employee' || state.authSource === 'employee-login'
  );
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  // Never offer the self-service payroll sheet when viewing another profile.
  const canView = isAuthenticated && isEmployeePortal && ownId != null &&
    String(ownId) === String(employeeId);
  const viewLabel = t('employees.profile.details.salary.viewDetails');
  const arabic = i18n.language?.toLowerCase().startsWith('ar');
  const getMonthLabel = (salary) => {
    const period = getPayrollPeriod(salary);
    if (!period || !arabic) return `${salary.year} - ${formatMonth(salary.month)}`;
    return new Intl.DateTimeFormat('ar-EG', { year: 'numeric', month: 'short' })
      .format(new Date(period.year, period.month - 1, 1));
  };
  
  const salaryMonths = Array.isArray(salaryData?.months) ? salaryData.months : [];
  const periods = canView && !isLoading ? getPortalSalaryHistoryPeriods(salaryMonths) : [];
  const payrollQueries = useQueries({
    queries: periods.map(({ year, month, shouldFetch }) => ({
      ...getPortalPayrollSheetQuery(
        { employeeId: ownId, year, month },
        salariesApi.getPortalPayrollSheet
      ),
      enabled: shouldFetch,
    })),
  });
  const queriesByPeriod = new Map(periods.map(({ year, month }, index) => [
    `${year}-${month}`, payrollQueries[index],
  ]));

  const renderTotalSalary = (salary) => {
    // HR profile/payroll behavior is unchanged. The employee history must
    // never fall back to its inaccurate total_salary field.
    if (!isEmployeePortal) return formatCurrency(salary.total_salary);
    if (!canView || getPortalPayrollLockState(salary) === false) return '—';
    const period = getPayrollPeriod(salary);
    if (!period) return '—';
    const query = queriesByPeriod.get(`${period.year}-${period.month}`);
    if (!query) return '—';
    if (query.isFetching || (query.isPending && query.fetchStatus === 'paused')) {
      return (
        <div className="inline-flex" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-4 w-20" />
        </div>
      );
    }
    if (query.isError) return '—';
    const amount = getFinalPortalNetSalary(query.data, salary);
    return amount === null ? '—' : formatCurrency(amount);
  };

  const salaryColumns = [
    { key: 'period', label: t('tables.headers.period') },
    { key: 'rewards', label: t('tables.headers.rewards') },
    { key: 'deductions', label: t('tables.headers.deductions') },
    { key: 'commission', label: t('tables.headers.commission') },
    { key: 'total_salary', label: t('tables.headers.totalSalary') },
    ...(canView ? [{ key: 'actions', label: t('tables.headers.actions') }] : []),
  ];
  if (isLoading) {
    return (
      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <CardContent className="p-0">
          <div className="p-4">
            <p className="text-sm font-semibold text-slate-900">{t('employees.profile.details.salary.title')}</p>
          </div>
          <div className="border-t border-slate-100">
            <div className="p-8 space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="h-10 w-full animate-pulse rounded-md bg-slate-100" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <CardContent className="p-0">

        <div className="border-t border-slate-100">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 border-slate-200">
                {salaryColumns.map((col) => (
                  <TableHead key={col.key} className="h-10 px-4 text-xs font-medium text-slate-700">
                    {col.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {salaryMonths.length > 0 ? (
                salaryMonths.map((salary, index) => (
                  <TableRow key={index} className="border-slate-100">
                    <TableCell className="py-3 px-4 text-sm text-slate-900">
                      {getMonthLabel(salary)}
                    </TableCell>
                    <TableCell className="py-3 px-4 text-sm text-slate-900">
                      {formatCurrency(salary.rewards)}
                    </TableCell>
                    <TableCell className="py-3 px-4 text-sm text-slate-900">
                      {formatCurrency(salary.deductions)}
                    </TableCell>
                    <TableCell className="py-3 px-4 text-sm text-slate-900">
                      {formatCurrency(salary.commission)}
                    </TableCell>
                    <TableCell className="py-3 px-4 text-sm font-medium text-slate-900">
                      {renderTotalSalary(salary)}
                    </TableCell>
                    {canView && (
                      <TableCell className="py-3 px-4">
                        <Button type="button" variant="outline" size="sm"
                          disabled={!getPayrollPeriod(salary)}
                          aria-label={`${viewLabel} — ${getMonthLabel(salary)}`}
                          onClick={() => setSelectedPeriod(getPayrollPeriod(salary))}>
                          <Eye className="size-4" aria-hidden="true" />
                          {viewLabel}
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={salaryColumns.length} className="py-8 text-center text-sm text-slate-500">
                    {t('employees.profile.details.salary.noSalaryHistory')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {canView && selectedPeriod && (
        <EmployeeSalaryDetailsModal
          key={`${ownId}-${selectedPeriod.year}-${selectedPeriod.month}`}
          employeeId={ownId}
          period={selectedPeriod}
          profile={profile}
          onClose={() => setSelectedPeriod(null)}
        />
      )}
    </Card>
  );
}
