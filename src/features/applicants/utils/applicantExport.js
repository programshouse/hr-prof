import { toast } from 'sonner';
import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import { extractListRows } from '@/utils/extractListRows';

function resolveEmpName(id, employees = [], preferArabic = false) {
  if (id === null || id === undefined || id === '') return '';
  const list = extractListRows(employees, ['employees']);
  const emp = list.find(e => String(e?.id ?? e?.employee_id ?? e?.value) === String(id));
  return emp ? resolveEmployeeDisplayName(emp, { preferArabic }) || emp.name || emp.full_name || emp.employee_name || emp.label || '' : '';
}

export async function exportApplicantProfile({
  applicant, rawData, t, i18n, customSignatures = null, downloadCv = false, employees = [],
}) {
  if (!applicant) {
    toast.error(t('applicants.profile.export.noData', 'No applicant data available'));
    return;
  }
  try {
    const { exportApplicantFormPdf, formValue } = await import('./applicantFormPdf');
    const isRTL = String(i18n?.language || '').toLowerCase().startsWith('ar');
    const source = rawData?.data?.applicant ?? rawData?.data ?? rawData?.applicant ?? rawData ?? {};
    const toArray = (value, keys) => {
      const rows = extractListRows(value, keys);
      if (rows.length || Array.isArray(value)) return rows;
      return value && typeof value === 'object'
        ? Object.values(value).filter(item => item && typeof item === 'object' && ('url' in item || 'label' in item))
        : [];
    };
    const documents = toArray(applicant.documents != null ? applicant.documents : source.documents, ['documents']);
    const cvUrl = documents.find(d => String(d?.label || '').toUpperCase() === 'CV')?.url || applicant.cv || source.cv || null;
    const certificationUrl = documents.find(d => String(d?.label || '').toUpperCase() === 'CERTIFICATION')?.url || applicant.certification_attatchment || source.certification_attatchment || null;
    const coverLetter = applicant.coverLetter || source.cover_letter;
    const links = toArray(applicant.links != null ? applicant.links : source.links, ['links']);
    const additional = [
      ['CV / Resume', cvUrl || 'Not Uploaded'],
      ['Certification Attachment', certificationUrl],
      ['Cover Letter', coverLetter],
      ...links.map(link => [link?.label || 'Profile Link', link?.url]),
    ];
    const signature = (role, key, rawKey) => {
      const custom = customSignatures?.[key] || {};
      const manager = source[rawKey] || {};
      const id = source[`${rawKey}_id`] ?? manager.id ?? manager.employee_id ?? applicant[`${rawKey}_id`] ?? applicant.hiring?.[`${key}Id`];
      const name = custom.name || resolveEmpName(id, employees, isRTL) || resolveEmployeeDisplayName(manager, { preferArabic: isRTL }) || source[`${rawKey}_name`] || manager.name || manager.full_name || applicant[`${rawKey}_name`] || applicant.hiring?.[`${key}Name`] || '';
      const notes = custom.notes || source[`${rawKey}_note`] || applicant[`${rawKey}_note`] || applicant.hiring?.[`${key}Note`] || '';
      return { role, name, notes, date: custom.date, decision: custom.decision, signature: custom.signature };
    };
    const signatures = [signature('Line Manager', 'lineManager', 'hiring_manager'), signature('HR Manager', 'hrManager', 'hiring_hr')];
    const code = formValue(applicant.applicantCode) || formValue(source.applicant_code) || applicant.id;
    await exportApplicantFormPdf({ applicant, rawData, additional, signatures, fileName: `applicant-profile-${code}` });
    if (downloadCv && cvUrl) {
      try {
        const link = document.createElement('a');
        link.href = cvUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const ext = String(cvUrl).split('.').pop()?.split('?')[0] || 'pdf';
        link.download = `applicant-cv-${code}.${ext}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } catch (err) { console.warn('Auto-download CV failed:', err); }
    }
    toast.success(t('applicants.profile.export.success', 'Applicant profile exported successfully'));
  } catch (error) {
    console.error('Applicant profile PDF export failed:', error);
    toast.error(t('applicants.profile.export.error', 'Failed to export applicant profile'));
  }
}
