import { extractListRows } from '@/utils/extractListRows';
import { useQuery } from '@tanstack/react-query';
import { departmentApi } from '@/features/settings/api/department.api';
import i18n from '@/i18n';

export function useAllDepartments({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['departments', i18n.language],
    queryFn: async () => {
      const res = await departmentApi.getDepartments();
      return extractListRows(res, ['departments']).filter(row => row && typeof row === 'object' && !Array.isArray(row));
    },
    enabled,
  });
}
