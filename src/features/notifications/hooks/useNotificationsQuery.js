import { useAuthStore } from '@/services/auth/auth.store';
import { useQuery } from '@tanstack/react-query';
import { fetchAllNotifications } from '../api/fetchAllNotifications';
import { notificationKeys } from '../api/notifications.keys';
import { countUnreadNotifications } from '../utils/notificationUtils';

const DEFAULT_PARAMS = {
  page: 1,
  per_page: 20,
  audience: 'system',
};

export function useNotificationsQuery(params = DEFAULT_PARAMS, options = {}) {
  const isEmployeeLogin = useAuthStore(
    (state) => state.role === 'employee' || state.authSource === 'employee-login'
  );
  const queryParams = { ...DEFAULT_PARAMS, ...params };

  return useQuery({
    queryKey: notificationKeys.list(queryParams),
    queryFn: async ({ signal }) => {
      if (isEmployeeLogin) return { rows: [], meta: {}, unreadCount: 0 };
      const { rows, meta } = await fetchAllNotifications(queryParams, signal);

      return {
        rows,
        meta,
        unreadCount: countUnreadNotifications(rows),
      };
    },
    staleTime: 0,
    ...options,
    enabled: !isEmployeeLogin && (options.enabled ?? true),
    refetchInterval: isEmployeeLogin ? false : (options.refetchInterval ?? 60_000),
    refetchOnWindowFocus: !isEmployeeLogin && (options.refetchOnWindowFocus ?? true),
  });
}
