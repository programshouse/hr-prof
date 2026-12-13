import { extractListRows } from '@/utils/extractListRows';
// src/shared/hooks/useAllSalaryMethods.js
import { useQuery } from '@tanstack/react-query';
import axiosClient from '@/services/http/axiosClient';

export function useAllSalaryMethods() {
  return useQuery({
    queryKey: ['salary-methods'],
    queryFn: async () => {
      const res = await axiosClient.get('/salary-methods');
      return extractListRows(res.data, ['salary_methods', 'salaryMethods']).filter(row => row != null && (typeof row === 'object' || typeof row === 'string'));
    },
  });
}