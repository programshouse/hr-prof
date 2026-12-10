import { getEmployeePreferredName, resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { remotelyApi } from '../api/remotely.api';

const duration = (value) => {
  if (value == null || value === '' || !Number.isFinite(Number(value)) || Number(value) < 0) return '—';
  const seconds = Math.round(Number(value));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0')).join(':');
};

export default function TrackerReportModal({ remote, onClose }) {
  const { t, i18n } = useTranslation();
  const ar = i18n.language?.startsWith('ar');
  const label = (en, arabic) => ar ? arabic : en;
  const { data: report, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['remotely', 'tracker-report', remote.id],
    queryFn: ({ signal }) => remotelyApi.getTrackerReport(remote.id, signal),
    enabled: remote.id != null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const days = Array.isArray(report?.days) ? report.days : [];
  const sessions = days.flatMap((day) => Array.isArray(day.sessions) ? day.sessions : []);
  const metrics = [
    ['active', label('Active', 'نشط'), 'text-emerald-700'],
    ['idle', label('Idle', 'خامل'), 'text-amber-700'],
    ['inactive', label('Inactive', 'غير نشط'), 'text-red-700'],
    ['activating', label('Activating', 'قيد التفعيل'), 'text-blue-700'],
  ];
  const total = (key) => sessions.length && sessions.every((s) => s[key] != null && s[key] !== '' && Number.isFinite(Number(s[key])) && Number(s[key]) >= 0)
    ? sessions.reduce((sum, s) => sum + Number(s[key]), 0) : null;
  const status = report?.status === 'unavailable' ? 'unavailable' : report?.is_used === true || report?.status === 'used' ? 'used' : report?.is_used === false || report?.status === 'not_used' ? 'notUsed' : 'unavailable';
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent dir={ar ? 'rtl' : 'ltr'} className="sm:max-w-[1150px] max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pe-8">
          <DialogTitle>{label('Tracker Report', 'تقرير التراكر')}</DialogTitle>
          <DialogDescription>{getEmployeePreferredName(report) || getEmployeePreferredName(remote) || report?.employee_name || resolveEmployeeDisplayName(remote.employee) || remote.employeeName || '—'} · #{report?.employee_code || remote.employee?.code || '—'}</DialogDescription>
        </DialogHeader>
        {isPending ? <p role="status" className="py-12 text-center">{label('Loading tracker report…', 'جارٍ تحميل تقرير التراكر…')}</p> : isError ? (
          <div role="alert" className="space-y-3 py-8 text-center">
            <p className="text-red-600">{label('Could not load the tracker report.', 'تعذر تحميل تقرير التراكر.')}</p>
            <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>{label('Retry', 'إعادة المحاولة')}</Button>
          </div>
        ) : report && (
          <div className="space-y-5 min-w-0">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span>{label('From', 'من')}: <b>{report.from_date || remote.from || '—'}</b></span>
              <span>{label('To', 'إلى')}: <b>{report.to_date || remote.to || '—'}</b></span>
              <span className={`rounded-md px-3 py-1 font-medium ${status === 'used' ? 'bg-emerald-100 text-emerald-700' : status === 'notUsed' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>{t(`remotely.trackerStatus.${status}`)}</span>
              <span>{label('Sessions', 'الجلسات')}: <b>{report.session_count ?? sessions.length}</b></span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {metrics.map(([key, title, color]) => <div key={key} className="rounded-lg border p-3"><div className="text-sm text-gray-500">{title}</div><div dir="ltr" className={`text-lg font-semibold tabular-nums ${color}`}>{duration(total(key))}</div></div>)}
            </div>
            {!sessions.length && <p className="rounded-lg border p-6 text-center text-gray-500">{status === 'unavailable' ? label('Tracker report is unavailable.', 'تقرير التراكر غير متاح.') : label('No tracker sessions recorded for this request.', 'لا توجد جلسات تراكر مسجلة لهذا الطلب.')}</p>}
            {days.map((day, index) => (
              <section key={`${day.date}-${index}`} className="min-w-0 rounded-lg border">
                <h3 className="bg-gray-50 px-4 py-3 font-semibold">{day.date || '—'} · {Array.isArray(day.sessions) ? day.sessions.length : 0} {label('sessions', 'جلسات')}</h3>
                {(Array.isArray(day.sessions) ? day.sessions : []).map((session, i) => (
                  <div key={`${session.timesheet_id}-${i}`} className="space-y-3 border-t p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><h4 className="font-semibold break-words">{session.task_title || '—'}</h4><p className="text-sm text-gray-500">{session.project_title || '—'}</p></div>
                      <span className="rounded-md bg-gray-100 px-2 py-1 text-xs">{session.status === 'stopped' ? label('Stopped', 'متوقف') : session.status || '—'}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
                      <span>{label('Task ID', 'رقم المهمة')}: {session.task_id ?? '—'}</span>
                      <span>{label('Timesheet ID', 'رقم سجل الوقت')}: {session.timesheet_id ?? '—'}</span>
                      <span>{label('Created', 'وقت الإنشاء')}: {session.created_at || '—'}</span>
                      <span>{label('Activated', 'وقت التفعيل')}: {session.activated_at || '—'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {metrics.map(([key, title, color]) => <div key={key} className="rounded-md bg-gray-50 p-2 text-sm"><div className="text-gray-500">{title}</div><div dir="ltr" className={`font-semibold tabular-nums ${color}`}>{duration(session[key])}</div></div>)}
                      <div className="rounded-md bg-gray-50 p-2 text-sm"><div className="text-gray-500">{label('Elapsed', 'المدة الكلية')}</div><div dir="ltr" className="font-semibold tabular-nums">{duration(session.diff_minutes == null ? null : Number(session.diff_minutes) * 60)}</div></div>
                    </div>
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}
        <div className="flex justify-end"><Button variant="outline" onClick={onClose}>{label('Close', 'إغلاق')}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
