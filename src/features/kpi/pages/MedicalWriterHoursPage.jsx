import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import PenaltyModal from '@/features/penalties/components/PenaltyModal';
import { useSearchParams } from 'react-router-dom';

import { MonthNavigation } from '@/features/fingerprintIssues/components/MonthNavigation';
import { Pagination } from '@/components/ui/Pagination';
import PageSizeSelect from '@/components/shared/PageSizeSelect';
import { EmptyState } from '@/components/error/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';

import { useAuthStore } from '@/services/auth/auth.store';
import EmployeeFilters from '@/features/employees/components/EmployeeFilters';
import { useDebounce } from '@/shared/hooks/useDebounce';

import {
  getComparisonEmployeeMatches,
  compareMedicalWriterHours,
} from '../api/medicalWriterHours.api';

const columns = [
  'employee_code',
  'employee_name',
  'position',
  'prof_hours',
  'hr_fingerprint_hours',
  'difference_hours',
  'difference_percent',
  'prof_sessions',
  'hr_verified_days',
];

const numeric = new Set([
  'prof_hours',
  'hr_fingerprint_hours',
  'difference_hours',
  'difference_percent',
  'prof_sessions',
  'hr_verified_days',
]);

const currentMonth = () => {
  const now = new Date();

  return new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  );
};

const empty = [];

export default function MedicalWriterHoursPage() {
  const { t } = useTranslation();

  const tr = (key, options) =>
    t(`medicalWriterHours.${key}`, options);

  const user = useAuthStore((state) => state.user);

  // State

  const [penaltyEmployee, setPenaltyEmployee] = useState(null);

  const [date, setDate] = useState(currentMonth);

  const [thresholdInput, setThresholdInput] = useState('5');

  const debouncedThreshold = useDebounce(thresholdInput, 500);

  const threshold = Number(debouncedThreshold);

  const thresholdValid =
    debouncedThreshold.trim() !== '' &&
    Number.isFinite(threshold) &&
    threshold >= 0;

  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState(() =>
    Object.fromEntries(searchParams.entries())
  );

  const [page, setPage] = useState(1);

  const [size, setSize] = useState(10);

  const [sort, setSort] = useState({
    key: 'difference_percent',
    desc: true,
  });

  const year = date.getFullYear();
  const month = date.getMonth() + 1;

  // Comparison Query

  const query = useQuery({
    queryKey: [
      'medical-writer-hours-compare',
      user?.id,
      user?.company_id,
      year,
      month,
      threshold,
    ],

    queryFn: ({ signal }) =>
      compareMedicalWriterHours(
        {
          year,
          month,
          threshold_percent: threshold,
        },
        signal
      ),

    enabled: thresholdValid,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const rows = query.data || empty;

  // Employee Filters

  const structuralFilters = useMemo(
    () =>
      Object.fromEntries(
        [
          'shift_id',
          'department_id',
          'branch_id',
          'employment_type',
          'is_active',
          'join_date_from',
          'join_date_to',
          'end_date_from',
          'end_date_to',
        ]
          .filter(
            (key) =>
              filters[key] != null &&
              filters[key] !== '' &&
              filters[key] !== 'all'
          )
          .map((key) => [key, filters[key]])
      ),
    [filters]
  );

  const hasStructuralFilters =
    Object.keys(structuralFilters).length > 0;

  const employeeQuery = useQuery({
    queryKey: [
      'medical-writer-employee-matches',
      user?.id,
      user?.company_id,
      structuralFilters,
    ],

    queryFn: ({ signal }) =>
      getComparisonEmployeeMatches(
        structuralFilters,
        signal
      ),

    enabled: hasStructuralFilters,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const matches = employeeQuery.data;

  // Loading and Error States

  const busy =
    query.isFetching ||
    (hasStructuralFilters && employeeQuery.isFetching);

  const failure = query.isError
    ? query
    : hasStructuralFilters && employeeQuery.isError
      ? employeeQuery
      : null;

  // Filtering and Sorting

  const filtered = useMemo(
    () =>
      rows
        .filter((row) => {
          const search = `${row.employee_name ?? ''} ${
            row.employee_code ?? ''
          }`.toLowerCase();

          const code = String(row.employee_code ?? '')
            .trim()
            .replace(/^0+(?=\d)/, '');

          const employeeId = row.employee_id ?? row.id;

          const matchesEmployee =
            !hasStructuralFilters ||
            Boolean(
              (code && matches?.codes.has(code)) ||
                (employeeId != null &&
                  matches?.ids.has(String(employeeId)))
            );

          return (
            matchesEmployee &&
            search.includes(
              String(filters.search ?? '')
                .trim()
                .toLowerCase()
            )
          );
        })
        .sort((a, b) => {
          const av = a[sort.key];
          const bv = b[sort.key];

          const result = numeric.has(sort.key)
            ? Number(av ?? 0) - Number(bv ?? 0)
            : String(av ?? '').localeCompare(
                String(bv ?? ''),
                undefined,
                { numeric: true }
              );

          return sort.desc ? -result : result;
        }),
    [
      rows,
      filters.search,
      sort,
      hasStructuralFilters,
      matches,
    ]
  );

  // Pagination

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / size)
  );

  const currentPage = Math.min(page, totalPages);

  const visible = filtered.slice(
    (currentPage - 1) * size,
    currentPage * size
  );

  // Helpers

  const format = (value, digits = 2) =>
    value == null ||
    value === '' ||
    !Number.isFinite(Number(value))
      ? '—'
      : Number(value).toFixed(digits);

  const changeMonth = (value) => {
    setDate(
      new Date(
        value.getFullYear(),
        value.getMonth(),
        1
      )
    );

    setPage(1);
  };

  const reset = () => {
    setDate(currentMonth());

    setThresholdInput('5');

    setFilters({});

    setSearchParams({}, { replace: true });

    setSize(10);

    setPage(1);

    setSort({
      key: 'difference_percent',
      desc: true,
    });
  };

  return (
    <div className="space-y-6">
      {/* Month Navigation */}

      <div className="flex flex-wrap items-end gap-3">
        <MonthNavigation
          date={date}
          onDateChange={changeMonth}
        />

        {/* 
        <div className="space-y-1">
          <label
            htmlFor="comparison-threshold"
            className="text-sm font-medium"
          >
            {tr('threshold')}
          </label>

          <Input
            id="comparison-threshold"
            type="number"
            min="0"
            step="0.01"
            value={thresholdInput}
            onChange={(e) => {
              setThresholdInput(e.target.value);
              setPage(1);
            }}
            className="h-10 w-36 rounded-xl border-slate-200"
          />
        </div>
        */}

        {/*
        <Button
          variant="outline"
          onClick={reset}
        >
          {tr('reset')}
        </Button>
        */}
      </div>

      {/* Employee Filters */}

      <EmployeeFilters
        filters={filters}
        onFiltersChange={(next) => {
          setFilters(next || {});
          setPage(1);
        }}
        showStatus
        hidePosition
      />

      {/* Page Size */}

      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-slate-500">
          {tr('entries')}
        </span>

        <PageSizeSelect
          value={size}
          onChange={(value) => {
            setSize(value);
            setPage(1);
          }}
        />
      </div>

      {/* Comparison Table */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Table>
          {/* Table Header */}

          <TableHeader>
            <TableRow className="h-16 bg-slate-50 hover:bg-slate-50">
              {columns.map((key) => (
                <TableHead
                  key={key}
                  aria-sort={
                    sort.key === key
                      ? sort.desc
                        ? 'descending'
                        : 'ascending'
                      : 'none'
                  }
                  className="px-6 text-xs font-bold text-slate-900"
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1"
                    onClick={() => {
                      setSort((prev) => ({
                        key,
                        desc:
                          prev.key === key
                            ? !prev.desc
                            : false,
                      }));

                      setPage(1);
                    }}
                  >
                    {tr(`columns.${key}`)}
                  </button>
                </TableHead>
              ))}
              <TableHead className="px-6 text-center text-xs font-bold text-slate-900">
                {t('penalties.modal.addPenalty')}
              </TableHead>
            </TableRow>
          </TableHeader>

          {/* Table Body */}

          <TableBody>
            {busy ? (
              // Loading State

              Array.from(
                { length: Math.min(size, 10) },
                (_, index) => (
                  <TableRow key={index}>
                    {columns.map((key) => (
                      <TableCell key={key}>
                        <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                      </TableCell>
                    ))}
                    <TableCell>
                      <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                    </TableCell>
                  </TableRow>
                )
              )
            ) : !thresholdValid ? (
              // Invalid Threshold

              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  className="py-10 text-center"
                >
                  {tr('threshold')} ≥ 0
                </TableCell>
              </TableRow>
            ) : failure ? (
              // Error State

              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  className="py-10 text-center"
                >
                  <p
                    role="alert"
                    className="text-red-600"
                  >
                    {failure.error?.response?.data?.message ||
                      tr('error')}
                  </p>

                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => failure.refetch()}
                  >
                    {tr('retry')}
                  </Button>
                </TableCell>
              </TableRow>
            ) : !visible.length ? (
              // Empty State

              <TableRow>
                <TableCell colSpan={columns.length + 1}>
                  <EmptyState title={tr('empty')} />
                </TableCell>
              </TableRow>
            ) : (
              // Employee Rows

              visible.map((row, index) => (
                <TableRow
                  key={`${row.employee_id}-${index}`}
                  className="h-[78px] border-slate-100 hover:bg-slate-50/50"
                >
                  {columns.map((key) => (
                    <TableCell
                      key={key}
                      className="px-6 text-xs font-semibold text-slate-900"
                    >
                      {key === 'employee_name' ? (
                        <div className="flex items-center gap-3">
                          <Avatar className="size-10">
                            <AvatarFallback>
                              {row.employee_name?.charAt(0) ||
                                '?'}
                            </AvatarFallback>
                          </Avatar>

                          {row.employee_name || '—'}
                        </div>
                      ) : key === 'difference_percent' ? (
                        <span className="font-bold text-amber-700">
                          {format(row[key])}

                          {row[key] != null && row[key] !== ''
                            ? '%'
                            : ''}
                        </span>
                      ) : [
                          'prof_hours',
                          'hr_fingerprint_hours',
                          'difference_hours',
                        ].includes(key) ? (
                        format(row[key])
                      ) : (
                        row[key] ?? '—'
                      )}
                    </TableCell>
                  ))}
                  <TableCell className="px-6 text-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="whitespace-nowrap"
                      disabled={!row.employee_id}
                      onClick={() => setPenaltyEmployee({
                        id: String(row.employee_id),
                        name: row.employee_name,
                      })}
                    >
                      <Plus className="size-4" />
                      {t('penalties.modal.addPenalty')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {penaltyEmployee && (
        <PenaltyModal
          open
          onOpenChange={(open) => !open && setPenaltyEmployee(null)}
          penalty={null}
          defaultEmployeeIds={[penaltyEmployee.id]}
          employeeName={penaltyEmployee.name}
          lockEmployee
        />
      )}

      {/* Pagination */}

      {!busy &&
        !failure &&
        thresholdValid &&
        filtered.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
    </div>
  );
}
