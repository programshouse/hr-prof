import { create } from 'zustand';
import { queryClient } from '@/lib/react-query';
import { toast } from 'sonner';
import { shiftApi } from '@/features/settings/api/shift.api';
import i18n from '@/i18n';

// Translation function - will be initialized when needed
let t = null;
export const setShiftTranslationFunction = (translationFn) => {
  t = translationFn;
};

const extractList = (cached) => {
  if (Array.isArray(cached)) return cached;
  if (Array.isArray(cached?.data)) return cached.data;
  if (Array.isArray(cached?.data?.data)) return cached.data.data;
  if (Array.isArray(cached?.shifts)) return cached.shifts;
  return [];
};

const getCachedShifts = () =>
  queryClient
    .getQueriesData({ queryKey: ['shifts'] })
    .flatMap(([, cached]) => extractList(cached));

export const useShiftStore = create((_set, get) => ({
  // Create new shift via API
  createShift: async (data) => {
    if (!data || !data.name_en) return;
    try {
      await shiftApi.createShift(data);
      await queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success(
        t
          ? t('messages.success.shiftCreated')
          : i18n.t('messages.success.shiftCreated', 'Shift created successfully')
      );
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (t
          ? t('messages.error.createShiftFailed')
          : i18n.t('messages.error.createShiftFailed', 'Failed to create shift'));
      toast.error(msg);
      throw err;
    }
  },

  updateShift: async (id, newData) => {
    if (id == null || !newData?.name_en) {
      throw new Error('Shift id and English name are required');
    }

    try {
      await shiftApi.updateShift(id, newData);
      await queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success(
        t
          ? t('messages.success.shiftUpdated')
          : i18n.t('messages.success.shiftUpdated', 'Shift updated successfully')
      );
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (t
          ? t('messages.error.updateShiftFailed')
          : i18n.t('messages.error.updateShiftFailed', 'Failed to update shift'));
      toast.error(msg);
      throw err;
    }
  },

  // Delete shift directly by id
  deleteShift: async (id) => {
    if (!id) return;
    try {
      await shiftApi.deleteShift(id);
      await queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success(
        t
          ? t('messages.success.shiftDeleted')
          : i18n.t('messages.success.shiftDeleted', 'Shift deleted successfully')
      );
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (t
          ? t('messages.error.deleteShiftFailed')
          : i18n.t('messages.error.deleteShiftFailed', 'Failed to delete shift'));
      toast.error(msg);
      throw err;
    }
  },

  // Delete shift identified by its name or object
  deleteShiftByName: async (name) => {
    if (!name) return;

    if (typeof name === 'object' && name?.id) {
      return get().deleteShift(name.id);
    }

    const shifts = getCachedShifts();
    const target = shifts.find((item) => {
      if (!item) return false;
      if (typeof item === 'string') return item === name;
      return (
        item.id === name ||
        String(item.id) === String(name) ||
        item.name_en === name ||
        item.name_ar === name ||
        item.name === name ||
        item.title_en === name ||
        item.title_ar === name ||
        item.title === name
      );
    });

    if (!target || !target.id) {
      // If name is a number or numeric string, try deleting by id directly
      if (typeof name === 'number' || (typeof name === 'string' && /^\d+$/.test(name))) {
        return get().deleteShift(name);
      }
      const notFoundMsg = t
        ? t('messages.error.shiftNotFound', 'Shift not found')
        : i18n.t('messages.error.shiftNotFound', 'Shift not found');
      toast.error(notFoundMsg);
      return;
    }

    return get().deleteShift(target.id);
  },
}));
