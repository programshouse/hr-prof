import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, MapPinned, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/services/auth/auth.store';
import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import ExternalMissionsTable from '../components/ExternalMissionsTable';
import { EmployeeMultiSelect } from '../components/AddEditMissionModal';
import { getMissionStatusLabel } from '../utils/missionStatus';
import { getPortalMissions, getPortalMissionTeam, createPortalMission } from '../api/portalMissions.api';

const STATUSES = ['upcoming', 'ongoing', 'finished', 'canceled'];
const EMPTY_FORM = { destination: '', purpose: '', start_date: '', end_date: '', employee_ids: [] };
const dateOnly = (value) => value ? String(value).slice(0, 10) : '—';
const messageOf = (error, fallback) =>
  Object.values(error?.response?.data?.errors || {}).flat()[0] ||
  error?.response?.data?.message || error?.message || fallback;

function MissionForm({ scope, members, submitting, onClose, onSave }) {
  const { t, i18n } = useTranslation();
  const ar = i18n.language?.startsWith('ar');
  const key = 'externalMissions.';
  const [form, setForm] = useState(EMPTY_FORM);
  const change = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));
  const valid = form.destination.trim() && form.purpose.trim() &&
    form.start_date && form.end_date && form.end_date >= form.start_date &&
    (scope !== 'team' || (
      form.employee_ids.length > 0 && form.employee_ids.length <= 100 &&
      form.employee_ids.every((id) => members.some((employee) => String(employee.id) === String(id)))
    ));

  return (
    <Dialog open onOpenChange={(next) => { if (!next && !submitting) onClose(); }}>
      <DialogContent dir={ar ? 'rtl' : 'ltr'} className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(key + 'modal.addTitle')}</DialogTitle>
          <DialogDescription>{t(key + 'portal.requestNote')}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          if (valid && !submitting) onSave(form);
        }}>
          {scope === 'team' && <div className="space-y-2">
            <Label>{t(key + 'modal.selectEmployees')}</Label>
            <EmployeeMultiSelect
              employees={members}
              value={form.employee_ids}
              onChange={(ids) => { if (!submitting) change('employee_ids', ids); }}
              disabled={submitting}
              placeholder={t(key + 'modal.selectEmployees')}
              isArabic={ar}
              t={t}
            />
          </div>}
          <div className="space-y-2">
            <Label htmlFor="mission-destination">{t(key + 'modal.destination')}</Label>
            <Input id="mission-destination" required maxLength={255} disabled={submitting}
              placeholder={t(key + 'modal.enterDestination')}
              value={form.destination} onChange={(e) => change('destination', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mission-purpose">{t(key + 'modal.purpose')}</Label>
            <Textarea id="mission-purpose" required disabled={submitting}
              placeholder={t(key + 'modal.enterPurpose')}
              value={form.purpose} onChange={(e) => change('purpose', e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="mission-start">{t(key + 'modal.startDate')}</Label>
              <Input id="mission-start" type="date" required disabled={submitting}
                value={form.start_date} onChange={(e) => change('start_date', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mission-end">{t(key + 'modal.endDate')}</Label>
              <Input id="mission-end" type="date" required min={form.start_date || undefined} disabled={submitting}
                value={form.end_date} onChange={(e) => change('end_date', e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t(key + 'modal.status')}</Label>
            <div className="rounded-lg border bg-slate-50 px-3 py-2 text-sm text-slate-700" aria-readonly="true">
              {t(key + 'status.upcoming')}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>{t(key + 'modal.cancel')}</Button>
            <Button type="submit" disabled={!valid || submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {t(key + 'modal.createMission')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MissionDetails({ mission, onClose }) {
  const { t, i18n } = useTranslation();
  const ar = i18n.language?.startsWith('ar');
  const key = 'externalMissions.';
  const fields = [
    [t(key + 'table.headers.missionId'), mission.id],
    [t(key + 'modal.destination'), mission.destination],
    [t(key + 'modal.startDate'), dateOnly(mission.start_date)],
    [t(key + 'modal.endDate'), dateOnly(mission.end_date)],
    [t(key + 'modal.status'), getMissionStatusLabel(mission.status, t)],
    [t(key + 'table.headers.employees'), (mission.employees || []).map((e) =>
      resolveEmployeeDisplayName(e, { preferArabic: ar }) || e.code || e.id).join(', ')],
  ];

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent dir={ar ? 'rtl' : 'ltr'} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t(key + 'portal.details')}</DialogTitle>
          <DialogDescription>#{mission.id}</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-3 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 break-words font-medium text-slate-800">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">{t(key + 'modal.purpose')}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{mission.purpose || '—'}</p>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>{t(key + 'viewModal.close')}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EmployeeMissions({ employeeId, isManager }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const key = 'externalMissions.';
  const [scope, setScope] = useState('self');
  const activeScope = isManager && scope === 'team' ? 'team' : 'self';
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState(null);

  const list = useQuery({
    queryKey: ['portal-missions', employeeId, activeScope, page, search, status],
    enabled: Boolean(employeeId),
    queryFn: ({ signal }) => getPortalMissions(activeScope, {
      page, limit: 10, keyword: search || undefined,
      status: status === 'all' ? undefined : status,
    }, signal),
    retry: false,
    staleTime: 30_000,
  });
  const team = useQuery({
    queryKey: ['portal-mission-team', employeeId],
    enabled: Boolean(employeeId && activeScope === 'team' && isManager),
    queryFn: ({ signal }) => getPortalMissionTeam(signal),
    staleTime: 60_000,
    retry: false,
  });
  const members = team.data || [];
  const ready = Boolean(list.data?.scope === activeScope && !list.isError);
  const canAdd = ready && (activeScope === 'self' || (!team.isError && members.length > 0));
  const create = useMutation({
    mutationFn: ({ scope: target, values }) => createPortalMission(target, values),
    onSuccess: async () => {
      setAdding(false);
      setPage(1);
      setStatus('all');
      setSearch('');
      setSearchInput('');
      toast.success(t(key + 'toasts.createSuccess'));
      await queryClient.invalidateQueries({ queryKey: ['portal-missions', employeeId] });
    },
    onError: (error) => toast.error(messageOf(error, t(key + 'toasts.saveFailed'))),
  });
  const goToScope = (next) => {
    if (create.isPending) return;
    setScope(next);
    setPage(1);
    setSelected(null);
    setAdding(false);
  };
  const rows = ready ? list.data.data.map((mission) => ({
    ...mission,
    start_date: dateOnly(mission.start_date),
    end_date: dateOnly(mission.end_date),
  })) : [];
  const totalPages = Math.max(1, Number(list.data?.pagination?.last_page) || 1);

  return (
    <div className="space-y-5 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <MapPinned className="size-6 text-primary" />
        <h1 className="text-lg font-semibold text-slate-900">{t('navigation.externalMissions')}</h1>
      </div>
      {isManager && (
        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label={t(key + 'portal.scope')}>
          {['self', 'team'].map((value) => (
            <Button key={value} type="button" variant={activeScope === value ? 'outline' : 'ghost'}
              aria-pressed={activeScope === value} disabled={create.isPending} onClick={() => goToScope(value)}>
              {t(key + (value === 'self' ? 'portal.myMissions' : 'portal.teamMissions'))}
            </Button>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
              <Input aria-label={t('filters.search', 'Search')} placeholder={t('filters.search', 'Search')}
                maxLength={255} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="w-56" />
              <Button type="submit" variant="outline" aria-label={t('filters.search', 'Search')}><Search className="size-4" /></Button>
            </form>
            <Select value={status} onValueChange={(value) => { setPage(1); setStatus(value); }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(key + 'portal.allStatuses')}</SelectItem>
                {STATUSES.map((value) => <SelectItem key={value} value={value}>{t(key + 'status.' + value)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" disabled={!canAdd || create.isPending} onClick={() => setAdding(true)}>
            <Plus className="size-4" />{t(key + 'addMission')}
          </Button>
        </div>
        {list.isError && <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm">
          <p>{messageOf(list.error, t(key + 'toasts.fetchMissionsFailed'))}</p>
          <Button variant="outline" onClick={() => list.refetch()}>{t(key + 'portal.retry')}</Button>
        </div>}
        {activeScope === 'team' && team.isError && <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm">
          <p>{messageOf(team.error, t(key + 'portal.teamError'))}</p>
          <Button variant="outline" onClick={() => team.refetch()}>{t(key + 'portal.retry')}</Button>
        </div>}
        {activeScope === 'team' && team.isSuccess && members.length === 0 && (
          <p className="mb-3 text-sm text-slate-500">{t(key + 'modal.noEmployeesFound')}</p>
        )}
        <ExternalMissionsTable portal missions={rows}
          isLoading={list.isLoading} error={list.isError ? t(key + 'toasts.fetchMissionsFailed') : null}
          currentPage={page} totalPages={totalPages} onPageChange={setPage}
          onView={setSelected} />
      </div>
      {adding && canAdd && <MissionForm scope={activeScope} members={members}
        submitting={create.isPending} onClose={() => setAdding(false)}
        onSave={(values) => create.mutate({ scope: activeScope, values })} />}
      {selected && <MissionDetails mission={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

export default function PortalMissionsPage() {
  const { user, role, isManager } = useAuthStore();
  const employeeId = user?.id ?? user?.employee_id;
  if (role !== 'employee') return <Navigate to="/external-missions" replace />;
  if (!employeeId) return null;
  return <EmployeeMissions key={String(employeeId)} employeeId={employeeId} isManager={isManager} />;
}
