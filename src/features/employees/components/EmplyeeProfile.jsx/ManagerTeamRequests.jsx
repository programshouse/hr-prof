// Only managers using the Employee Portal use this component.
// Keep the original team-records table available even when the new API is
// missing or returns a personal list; never send a team write to that API.
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import axiosClient from '@/services/http/axiosClient';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import { getRequestStatusColorClass, translateRequestStatus } from '@/utils/requestLabels';
import { toIsoDate } from './requestTypes.config';
import RequestFormDialog from './RequestFormDialog';
import DeleteConfirmDialog from './DeleteConfirmDialog';

const STATUSES = ['pending', 'approved', 'rejected'];
const employeeIdOf = (row) => String(row?.employee_id ?? row?.employee?.id ?? row?.id ?? '');
const requestEmployeeId = (row) => String(row?.employee_id ?? row?.employee?.id ?? '');
const statusOf = (value) => String(value ?? '').toLowerCase();
const scope = { scope: 'team' };

export default function ManagerTeamRequests({
  managerId, type, teamMembers, teamLoading, dateFilters, search,
  legacyRows = [], legacyLoading = false, renderTable,
}) {
  const { t, i18n } = useTranslation();
  const ar = i18n.language?.startsWith('ar');
  const local = (english, arabic) => ar ? arabic : english;
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [managerStatus, setManagerStatus] = useState('');
  const isHoliday = type === 'days-off';
  const endpoint = isHoliday ? '/portal/holidays' : '/portal/leaves';
  const pageSize = 10;
  const from = toIsoDate(dateFilters?.from) || undefined;
  const to = toIsoDate(dateFilters?.to) || undefined;
  const queryKey = ['portal-manager-requests', managerId, type, page, from, to, search];
  const members = useMemo(() => {
    const unique = new Map();
    for (const member of teamMembers || []) {
      const id = employeeIdOf(member);
      if (id && id !== String(managerId)) unique.set(id, { ...member, employee_id: id });
    }
    return [...unique.values()];
  }, [teamMembers, managerId]);
  const memberIds = useMemo(() => new Set(members.map(employeeIdOf)), [members]);

  const query = useQuery({
    queryKey,
    enabled: !!managerId,
    retry: false,
    queryFn: async () => {
      const response = await axiosClient.get(endpoint, {
        params: { ...scope, page, limit: pageSize, from, to, keyword: search || undefined },
      });
      return response.data;
    },
  });

  // Explicit server acknowledgement is required, even for an empty result.
  // A 200 response containing the manager's personal requests is NOT team access.
  const payload = query.data;
  const isPersonalList = Array.isArray(payload?.data) && payload.data.length > 0 &&
    payload.data.every((row) => requestEmployeeId(row) === String(managerId));
  const ready = !query.isError && payload?.scope === 'team' && payload?.status === true &&
    Array.isArray(payload?.data) && !payload.data.some((row) => requestEmployeeId(row) === String(managerId));
  const legacy = Array.isArray(legacyRows) ? legacyRows : [];
  const rows = ready ? payload.data : legacy;
  const totalPages = ready
    ? Math.max(1, Number(payload?.meta?.last_page) || 1)
    : Math.max(1, Math.ceil(legacy.length / pageSize));
  const displayPage = Math.min(page, totalPages);
  const displayed = ready ? rows : rows.slice((displayPage - 1) * pageSize, displayPage * pageSize);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['portal-manager-requests', managerId, type] }),
      queryClient.invalidateQueries({ queryKey: ['team-records', managerId] }),
      queryClient.invalidateQueries({ queryKey: ['team-records-chart', managerId] }),
    ]);
  };
  const showError = (error) => {
    const data = error?.response?.data;
    const fieldError = Object.values(data?.errors ?? {}).flat()[0];
    toast.error(fieldError || data?.message || error.message || local('Unable to save request', 'تعذر حفظ الطلب'));
  };
  const createMutation = useMutation({
    mutationFn: async ({ payload: form }) => {
      if (!ready) throw new Error(local('Team API is not ready', 'واجهة طلبات الفريق غير جاهزة'));
      const id = form instanceof FormData ? form.get('employee_id') : form.employee_id;
      if (!memberIds.has(String(id))) throw new Error(local('Select a team member', 'اختاري موظفًا من الفريق'));
      if (form instanceof FormData) form.set('status', 'pending');
      else form.status = 'pending';
      const response = await axiosClient.post(endpoint, form, { params: scope });
      const result = response.data?.data ?? response.data;
      if (result?.employee_id != null && String(result.employee_id) !== String(id)) {
        throw new Error(local('The server saved a different employee. Check the request before trying again.', 'حفظ الخادم الطلب لموظف مختلف. راجعي الطلب قبل تكرار المحاولة.'));
      }
      return response.data;
    },
    onSuccess: async () => {
      setOpen(false);
      setPage(1);
      toast.success(local('Request created successfully', 'تم إضافة الطلب بنجاح'));
      await refresh();
    },
    onError: showError,
  });
  const canEdit = (row) => ready && row?.id != null &&
    statusOf(row?.status) === 'pending' && memberIds.has(requestEmployeeId(row));
  const statusMutation = useMutation({
    mutationFn: async ({ row, value }) => {
      if (!canEdit(row) || !STATUSES.includes(value)) {
        throw new Error(local('This request cannot be edited', 'لا يمكن تعديل هذا الطلب'));
      }
      // Only send the manager's decision. Never overwrite the HR status.
      const response = await axiosClient.patch(`${endpoint}/${row.id}`, { manager_status: value }, { params: scope });
      return response.data;
    },
    onSuccess: async () => {
      setEditing(null);
      toast.success(local('Manager status updated', 'تم تحديث حالة المدير'));
      await refresh();
    },
    onError: showError,
  });

  // The confirmed team API, rather than the employee dropdown (which may
  // omit inactive members), defines which existing pending rows are visible.
  const canDelete = (row) => ready && row?.id != null &&
    Boolean(requestEmployeeId(row)) && requestEmployeeId(row) !== String(managerId) &&
    statusOf(row?.status) === 'pending' && payload.data.some((item) =>
      String(item.id) === String(row.id) &&
      requestEmployeeId(item) === requestEmployeeId(row) &&
      statusOf(item.status) === 'pending');
  const deleteMutation = useMutation({
    mutationFn: async (row) => {
      if (!canDelete(row)) {
        throw new Error(local('This request cannot be deleted', 'لا يمكن حذف هذا الطلب'));
      }
      const response = await axiosClient.delete(`${endpoint}/${row.id}`, { params: scope });
      if (response.data?.status !== true) {
        throw new Error(response.data?.message || local('Unable to delete request', 'تعذر حذف الطلب'));
      }
      return response.data;
    },
    onSuccess: async () => {
      setDeleting(null);
      if (page > 1 && rows.length === 1) setPage(page - 1);
      toast.success(local('Request deleted successfully', 'تم حذف الطلب بنجاح'));
      await refresh();
    },
    onError: showError,
  });
  const writing = createMutation.isPending || statusMutation.isPending || deleteMutation.isPending;

  const badge = (status) => (
    <span className={`inline-flex min-w-[84px] justify-center rounded-md px-3 py-1 text-xs font-medium ${getRequestStatusColorClass(status)}`}>
      {status ? translateRequestStatus(t, status) : '—'}
    </span>
  );
  const managerLabel = local('Manager Status', 'حالة المدير');
  const startEdit = (row) => {
    if (!canEdit(row)) return;
    const existing = statusOf(row.manager_status);
    setManagerStatus(STATUSES.includes(existing) ? existing : 'pending');
    setEditing(row);
  };
  const code = query.error?.response?.status;
  const apiMessage = query.isError
    ? code
      ? local(`Team API failed (HTTP ${code}).`, `حدث خطأ في طلبات الفريق (HTTP ${code}).`)
      : local('Unable to connect to the team API.', 'تعذر الاتصال بواجهة طلبات الفريق.')
    : isPersonalList
      ? local('The API returned your personal requests instead of your team. The backend team scope is not active.', 'الـ API بيرجع طلباتك الشخصية بدل طلبات الفريق. منطق scope=team غير مفعّل في الباك إند.')
      : local('The API did not confirm the team scope (scope: team).', 'لم يؤكد الـ API نطاق الفريق (scope: team).');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          disabled={!ready || teamLoading || members.length === 0 || writing}
          className="border-primary text-primary"
        >
          <Plus className="h-4 w-4" />
          {isHoliday ? local('Add Day Off', 'إضافة إجازة') : local('Add Leave', 'إضافة إذن')}
        </Button>
      </div>
      {!query.isLoading && !ready && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div>
            <p>{apiMessage}</p>
            <p className="mt-1 text-xs">{local('Existing team records are still displayed. Team writes are disabled until the API confirms access.', 'الطلبات القديمة ظاهرة زي ما كانت. الإضافة والتعديل يتوقفان لحين تأكيد صلاحية الفريق.')}</p>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={query.isFetching} onClick={() => query.refetch()}>
            {query.isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
            {local('Retry', 'إعادة المحاولة')}
          </Button>
        </div>
      )}
      {ready && !teamLoading && members.length === 0 && (
        <p className="text-sm text-slate-500">{local('No team members available.', 'لا يوجد أعضاء فريق متاحون.')}</p>
      )}
      {renderTable({
        rows: displayed,
        loading: ready ? query.isLoading : legacyLoading,
        managerStatusColumn: ready ? {
          key: 'manager_status',
          label: managerLabel,
          render: (row) => badge(row.manager_status),
        } : null,
        onEdit: ready ? startEdit : undefined,
        canEdit: (row) => canEdit(row) && !writing,
        onDelete: ready ? (row) => { if (!writing && canDelete(row)) setDeleting(row); } : undefined,
        canDelete: (row) => canDelete(row) && !writing,
      })}
      {totalPages > 1 && <Pagination currentPage={displayPage} totalPages={totalPages} onPageChange={setPage} />}
      {open && ready && (
        <RequestFormDialog
          open={open}
          onOpenChange={(next) => { if (!createMutation.isPending) setOpen(next); }}
          requestType={type}
          managerTeamMembers={members}
          isSubmitting={createMutation.isPending}
          onSubmit={(data) => createMutation.mutate(data)}
        />
      )}
      <DeleteConfirmDialog
        open={Boolean(deleting) && ready}
        onOpenChange={(next) => { if (!next && !deleteMutation.isPending) setDeleting(null); }}
        onConfirm={() => {
          if (!writing && canDelete(deleting)) deleteMutation.mutate(deleting);
        }}
        isLoading={deleteMutation.isPending}
        itemType={isHoliday ? 'day off' : 'leave'}
      />
      <Dialog open={Boolean(editing) && ready} onOpenChange={(next) => { if (!next && !statusMutation.isPending) setEditing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{local('Edit Manager Status', 'تعديل حالة المدير')}</DialogTitle>
            <DialogDescription>
              {resolveEmployeeDisplayName(editing?.employee ?? editing, { preferArabic: ar }) || ''}
              {editing?.date ? ` · ${editing.date}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{managerLabel}</label>
              <Select value={managerStatus} onValueChange={setManagerStatus} disabled={statusMutation.isPending}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map((status) => <SelectItem key={status} value={status}>{translateRequestStatus(t, status)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{local('Status (HR)', 'الحالة النهائية (HR)')}</label>
              <div>{badge(editing?.status)}</div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={statusMutation.isPending} onClick={() => setEditing(null)}>{local('Cancel', 'إلغاء')}</Button>
            <Button disabled={!editing || !canEdit(editing) || statusMutation.isPending || !STATUSES.includes(managerStatus)} onClick={() => statusMutation.mutate({ row: editing, value: managerStatus })}>
              {statusMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {local('Save', 'حفظ')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
