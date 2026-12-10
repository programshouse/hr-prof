import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import {
  formatInsuranceMoney,
  formatInsurancePercent,
  formatInsuranceStartDate,
} from './insuranceEmployeesUtils';

export function getInsuranceExportColumns(t) {
  return [
    { key: 'code', label: t('insuranceEmployees.export.code') },
    { key: 'name', label: t('insuranceEmployees.export.name') },
    { key: 'insurance_start_date', label: t('employees.form.insuranceStartDate') },
    { key: 'insurance_percentage', label: t('insuranceEmployees.table.insuranceRate') },
    { key: 'insurance_amount', label: t('insuranceEmployees.table.insuranceAmount') },
    {
      key: 'company_insurance_percent',
      label: t('insuranceEmployees.table.companyInsuranceRate'),
    },
    { key: 'company_insurance_amount', label: t('insuranceEmployees.table.amount') },
  ];
}

export function mapInsuranceRowsForExport(rows = []) {
  return rows.map((row) => ({
    ...row,
    name: row.id === 'total-insurance' ? row.name : resolveEmployeeDisplayName(row) || row.name,
    insurance_start_date: row.id === 'total-insurance'
      ? ''
      : formatInsuranceStartDate(row.insurance_start_date),
    insurance_percentage: formatInsurancePercent(row.insurance_percentage),
    insurance_amount: formatInsuranceMoney(row.insurance_amount),
    company_insurance_percent: formatInsurancePercent(row.company_insurance_percent),
    company_insurance_amount: formatInsuranceMoney(row.company_insurance_amount),
  }));
}
