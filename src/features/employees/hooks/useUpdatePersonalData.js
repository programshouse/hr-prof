// src/features/employees/hooks/useUpdatePersonalData.js
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { employeesApi } from '../api/employees.api';

export function useUpdatePersonalData() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, values, clearTaskManagers = false, clearContractAllowances = false }) =>
      employeesApi.updatePersonalData({ id, values, clearTaskManagers, clearContractAllowances }),

    onSuccess: () => {
      // refresh anything that depends on employee list/details
      queryClient.invalidateQueries();


      toast.success('Employee updated successfully');
    },

    onError: (error) => {
      const message = error?.response?.data?.message || 'Failed to update employee';
      toast.error(message);
    },
  });
}
