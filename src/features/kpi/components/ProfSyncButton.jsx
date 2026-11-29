import { useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { freelancersApi } from '../api/freelancers.api';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import axiosClient from '@/services/http/axiosClient';
import { useAuthStore } from '@/services/auth/auth.store';

export default function ProfSyncButton({ type, year, month, disabled = false, onBusyChange }) {
  const { i18n } = useTranslation();
  const ar = i18n.language?.startsWith('ar');
  const qc = useQueryClient();
  const admin = useAuthStore((state) => state.user?.is_super_admin);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('all');
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState('');
  const employees = useQuery({
    queryKey: ['prof-sync-freelancers', year, month],
    enabled: open && type === 'hours' && mode === 'selected',
    queryFn: async () => {
      const result = [];
      for (let page = 1; ; page++) {
        const response = await freelancersApi.getFreelancersReport({ year, month, page, limit: 100 });
        if (response?.status === false || !Array.isArray(response?.data)) throw new Error('Could not load employees');
        const rows = response.data;
        if (!rows.length) break;
        result.push(...rows);
        if (response.meta?.total != null ? result.length >= Number(response.meta.total) : rows.length < 100) break;
        if (page >= 1000) throw new Error('Employee list exceeds pagination limit');
      }
      return [...new Map(result.map(row => [row.id, row])).values()];
    },
  });
  const visible = (employees.data || []).filter(row => `${row.code ?? ''} ${row.full_name || row.name || ''}`.toLowerCase().includes(search.toLowerCase()));
  const tr = (en, arabic) => ar ? arabic : en;

  // The HR API remains responsible for authorizing the sync request.
  // Do not hide the hours action when the persisted admin flag is absent.
  if (type !== 'hours' && ![true, 1, '1', 'true'].includes(admin)) return null;

  const sync = async () => {
    if (lock.current || disabled) return;
    if (type === 'hours' && mode === 'selected' && (!selected.length || employees.isError || employees.isFetching)) return;
    lock.current = true;
    setBusy(true);
    onBusyChange?.(true);
    try {
      const base = String(axiosClient.defaults.baseURL || '').replace(/\/+$/, '').replace(/\/v1$/, '');
      const suffix = { kpi: '/medical-writer-kpi/sync', hours: '/worked-hours/sync', tasks: '/sync' }[type];
      const payload = { year, month, dry_run: false };
      if (type === 'hours' && mode === 'selected') payload.employee_ids = selected;
      const { data } = await axiosClient.post(`${base}/integrations/prof${suffix}`, payload);
      if (data?.status === false) throw new Error(data.message || 'Sync failed');
      setOpen(false);
      await qc.invalidateQueries();
      const stats = data?.stats;
      toast.success(ar ? 'تمت المزامنة بنجاح' : 'PROF sync completed', {
        description: stats ? Object.entries(stats).filter(([, value]) => typeof value === 'number').map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`).join(' · ') : data?.message,
      });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || (ar ? 'فشلت المزامنة' : 'Sync failed'));
    } finally {
      lock.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  return (
    <>
    <Button type="button" onClick={() => { setMode('all'); setSelected([]); setSearch(''); setOpen(true); }} disabled={busy || disabled} className="gap-2">
      <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
      {busy ? (ar ? 'جارٍ المزامنة...' : 'Syncing...') : (ar ? 'مزامنة من PROF' : 'Sync from PROF')}
    </Button>
    <Dialog open={open} onOpenChange={value => { if (!lock.current) setOpen(value); }}>
      <DialogContent className={type === 'hours' ? 'sm:max-w-lg' : 'sm:max-w-[400px]'} dir={ar ? 'rtl' : 'ltr'}>
        <DialogTitle className="flex items-center gap-2"><RefreshCw className="h-5 w-5 text-primary" />{tr('Confirm synchronization', 'تأكيد المزامنة')}</DialogTitle>
        <DialogDescription>{tr(`Sync PROF data for ${month}/${year}? Existing values may be updated.`, `مزامنة بيانات ${month}/${year} من PROF؟ قد يتم تحديث البيانات الحالية.`)}</DialogDescription>
        {type === 'hours' && <div className="space-y-3">
          <label className="flex items-center gap-2 rounded-lg border p-3 cursor-pointer"><input type="radio" checked={mode === 'all'} disabled={busy} onChange={() => setMode('all')} />{tr('All freelancers', 'جميع الموظفين المستقلين')}</label>
          <label className="flex items-center gap-2 rounded-lg border p-3 cursor-pointer"><input type="radio" checked={mode === 'selected'} disabled={busy} onChange={() => setMode('selected')} />{tr('Select employees', 'اختيار موظفين محددين')}</label>
          {mode === 'selected' && <div className="space-y-2">
            <input className="w-full rounded-lg border p-2 text-sm" placeholder={tr('Search by name or code', 'البحث بالاسم أو الكود')} value={search} onChange={e => setSearch(e.target.value)} disabled={busy} />
            <div className="flex items-center justify-between text-sm"><span>{selected.length} {tr('selected', 'تم اختيارهم')}</span><button type="button" className="text-primary" disabled={busy} onClick={() => setSelected([])}>{tr('Clear selection', 'إلغاء الاختيار')}</button></div>
            <div className="max-h-56 overflow-y-auto rounded-lg border divide-y">
              {employees.isFetching ? <p className="p-3 text-sm">{tr('Loading employees...', 'جارٍ تحميل الموظفين...')}</p> : employees.isError ? <button type="button" className="p-3 text-sm text-red-600" onClick={() => employees.refetch()}>{tr('Could not load employees. Retry', 'تعذر تحميل الموظفين. إعادة المحاولة')}</button> : visible.length ? visible.map(row => <label key={row.id} className="flex items-center gap-3 p-3 text-sm cursor-pointer"><input type="checkbox" disabled={busy} checked={selected.includes(row.id)} onChange={e => setSelected(prev => e.target.checked ? [...prev, row.id] : prev.filter(id => id !== row.id))} /><span>{row.code ?? row.id} - {row.full_name || row.name}</span></label>) : <p className="p-3 text-sm">{tr('No employees found', 'لا يوجد موظفون')}</p>}
            </div>
          </div>}
        </div>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>{tr('Cancel', 'إلغاء')}</Button>
          <Button type="button" onClick={sync} disabled={busy || disabled || (type === 'hours' && mode === 'selected' && (!selected.length || employees.isFetching || employees.isError))}><RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />{busy ? tr('Syncing...', 'جارٍ المزامنة...') : tr('Confirm sync', 'تأكيد المزامنة')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
