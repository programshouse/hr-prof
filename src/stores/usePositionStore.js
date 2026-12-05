import { create } from 'zustand';
import { toast } from 'sonner';
import { queryClient } from '@/lib/react-query';
import { positionApi } from '@/features/settings/api/position.api';

export const usePositionStore = create((_set, _get) => ({
  // data: { title_en, description_en, branch_id? }
  createPosition: async (data) => {
    if (!data || !data.title_en) return;
    
    try {
      await positionApi.createPosition(data);
      await queryClient.invalidateQueries({ queryKey: ['positions'] });
      toast.success('Position created successfully');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to create position';
      toast.error(msg);
      throw err;
    }
  },

  // data: { title_en, description_en, department_id? }
  updatePosition: async (id, data) => {
    if (id == null || !data?.title_en) {
      throw new Error('Position id and English title are required');
    }

    const payload = {
      ...(data.department_id !== undefined && { department_id: data.department_id }),
      title_en: data.title_en,
      ...(data.title_ar !== undefined && { title_ar: data.title_ar }),
      ...(data.description_en !== undefined && { description_en: data.description_en }),
      ...(data.description_ar !== undefined && { description_ar: data.description_ar }),
    };

    try {
      await positionApi.updatePosition(id, payload);
      await queryClient.invalidateQueries({ queryKey: ['positions'] });
      toast.success('Position updated successfully');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to update position';
      toast.error(msg);
      throw err;
    }
  },

  deletePosition: async (id, payload) => {
    if (!id) return;
    try {
      await positionApi.deletePosition(id, payload);
      await queryClient.invalidateQueries({ queryKey: ['positions'] });
      toast.success('Position deleted successfully');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to delete position';
      toast.error(msg);
      throw err;
    }
  },

  deletePositionByName: async (name) => {
    if (!name) return;

    if (typeof name === 'object' && name?.id) {
      return usePositionStore.getState().deletePosition(name.id, { department_id: name.department_id });
    }

    const extractList = (cached) => {
      if (Array.isArray(cached)) return cached;
      if (Array.isArray(cached?.data)) return cached.data;
      if (Array.isArray(cached?.data?.data)) return cached.data.data;
      if (Array.isArray(cached?.positions)) return cached.positions;
      return [];
    };

    const positions = queryClient
      .getQueriesData({ queryKey: ['positions'] })
      .flatMap(([, cached]) => extractList(cached));

    const target = positions.find((item) => {
      if (!item) return false;
      if (typeof item === 'string') return item === name;
      return (
        item.id === name ||
        String(item.id) === String(name) ||
        item.title_en === name ||
        item.title_ar === name ||
        item.title === name ||
        item.name_en === name ||
        item.name_ar === name ||
        item.name === name ||
        item.position_name === name
      );
    });

    if (!target || !target.id) {
      if (typeof name === 'number' || (typeof name === 'string' && /^\d+$/.test(name))) {
        return usePositionStore.getState().deletePosition(name);
      }
      toast.error('Position not found');
      return;
    }

    const payload = {
      department_id: target.department_id,
    };

    return usePositionStore.getState().deletePosition(target.id, payload);
  },
}));
