import { extractListRows } from '@/utils/extractListRows';
import { useQuery } from '@tanstack/react-query';
import { branchApi } from '@/features/settings/api/branch.api';
import i18n from '@/i18n';

export function useAllBranches({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['branches', i18n.language],
    queryFn: async () => {
      const res = await branchApi.getBranches();
      return extractListRows(res, ['branches']).filter(row => row && typeof row === 'object' && !Array.isArray(row));
    },
    enabled,
  });
}
