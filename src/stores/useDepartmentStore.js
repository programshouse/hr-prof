import { create } from 'zustand';
import { toast } from 'sonner';
import { departmentApi } from '@/features/settings/api/department.api';
import { queryClient } from '@/lib/react-query';

export const useDepartmentStore = create((_set, _get) => ({
  createDepartment: async (payload) => {
    if (!payload?.name_en || !payload?.name_ar) return;

    try {
      await departmentApi.createDepartment({
        name_en: payload.name_en,
        name_ar: payload.name_ar,
      });

      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Department created successfully');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to create department';
      toast.error(msg);
      throw err;
    }
  },

  updateDepartment: async (id, payload) => {
    if (id == null || !payload?.name_en || !payload?.name_ar) {
      throw new Error('Department id and names are required');
    }

    try {
      await departmentApi.updateDepartment(id, {
        name_en: payload.name_en,
        name_ar: payload.name_ar,
      });

      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Department updated successfully');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to update department';
      toast.error(msg);
      throw err;
    }
  },

  deleteDepartment: async (id) => {
    if (!id) return;
    try {
      await departmentApi.deleteDepartment(id);
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Department deleted successfully');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to delete department';
      toast.error(msg);
      throw err;
    }
  },

  deleteDepartmentByName: async (name) => {
    if (!name) return;

    if (typeof name === 'object' && name?.id) {
      return useDepartmentStore.getState().deleteDepartment(name.id);
    }

    const extractList = (cached) => {
      if (Array.isArray(cached)) return cached;
      if (Array.isArray(cached?.data)) return cached.data;
      if (Array.isArray(cached?.data?.data)) return cached.data.data;
      if (Array.isArray(cached?.departments)) return cached.departments;
      return [];
    };

    const departments = queryClient
      .getQueriesData({ queryKey: ['departments'] })
      .flatMap(([, cached]) => extractList(cached));

    const target = departments.find((item) => {
      if (!item) return false;
      if (typeof item === 'string') return item === name;

      return (
        item.id === name ||
        String(item.id) === String(name) ||
        item.name_en === name ||
        item.name_ar === name ||
        item.name === name ||
        item.title === name ||
        item.department_name === name
      );
    });

    if (!target?.id) {
      if (typeof name === 'number' || (typeof name === 'string' && /^\d+$/.test(name))) {
        return useDepartmentStore.getState().deleteDepartment(name);
      }
      toast.error('Department not found');
      return;
    }

    return useDepartmentStore.getState().deleteDepartment(target.id);
  },
}));