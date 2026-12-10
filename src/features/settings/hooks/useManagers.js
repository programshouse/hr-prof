import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { managersApi } from '../api/managers.api';
import { managersKeys } from '../api/managers.keys';

export function useManagers() {
  return useQuery({
    queryKey: managersKeys.lists(),

    queryFn: async () => {
      const managers =
        await managersApi.getManagers();

      return managers.map((manager) => {
        const applicantId =
          manager.applicant?.id ||
          manager.applicant_id ||
          '';

        const fullName = resolveEmployeeDisplayName(manager);

        const formattedName =
          manager.id
            ? `${manager.id} - ${fullName}`
            : fullName;

        return {
          ...manager,

          employee_name:
            fullName,

          employee_code:
            applicantId,

          formatted_name:
            formattedName,
        };
      });
    },
  });
}


/* =========================================================
   REPLACE MANAGER
========================================================= */

export function useReplaceManager() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      oldManagerId,
      newManagerId,
    }) =>
      managersApi.replaceManager({
        oldManagerId,
        newManagerId,
      }),

    onSuccess: () => {
      /*
       * Reload managers after replacement
       */
      queryClient.invalidateQueries({
        queryKey:
          managersKeys.lists(),
      });
    },
  });
}