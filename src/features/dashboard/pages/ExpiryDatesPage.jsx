import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, FileClock } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useAuthStore } from '@/services/auth/auth.store';
import {
  NATIONAL_ID_EXPIRY_PERMISSIONS,
  CONTRACT_EXPIRY_PERMISSIONS,
  hasItemPermission,
  toBooleanFlag,
} from '@/lib/permissions';
import ExpiringEmployeesTables from '../components/ExpiringEmployeesTables';

export default function ExpiryDatesPage() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, permissions: storePermissions } = useAuthStore();
  const permissions = Array.isArray(user?.permissions) && user.permissions.length > 0
    ? user.permissions
    : Array.isArray(storePermissions) ? storePermissions : [];
  const isSuperAdmin = toBooleanFlag(user?.is_super_admin);
  const tabs = [
    { value: 'nationalIds', label: t('navigation.expiryDate', 'National ID Expiry Date').trim(), icon: CreditCard, permissions: NATIONAL_ID_EXPIRY_PERMISSIONS },
    { value: 'contracts', label: t('navigation.contract', 'Contract Expiry Date'), icon: FileClock, permissions: CONTRACT_EXPIRY_PERMISSIONS },
  ].filter((tab) => hasItemPermission(tab.permissions, permissions, isSuperAdmin));

  if (!tabs.length) return <Navigate to="/unauthorized" replace />;

  const requestedTab = searchParams.get('tab');
  const activeTab = tabs.some((tab) => tab.value === requestedTab)
    ? requestedTab
    : tabs[0].value;

  const changeTab = (value) => {
    if (value === activeTab || !tabs.some((tab) => tab.value === value)) return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('tab', value);
      // A highlight from a notification applies only to its original report.
      next.delete('employee');
      return next;
    });
  };

  return (
    <Tabs
      value={activeTab}
      onValueChange={changeTab}
      dir={i18n.dir()}
      className="w-full min-w-0 space-y-4"
    >
      <TabsList aria-label={t('navigation.expiry', 'Expiry')} className="h-auto max-w-full flex-wrap justify-start gap-1 p-1">
        {tabs.map(({ value, label, icon: Icon }) => (
          <TabsTrigger key={value} value={value} className="gap-2 px-4 py-2.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Icon className="size-4 shrink-0" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({ value }) => (
        <TabsContent key={value} value={value} className="mt-0 min-w-0">
          {activeTab === value && <ExpiringEmployeesTables key={value} type={value} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
