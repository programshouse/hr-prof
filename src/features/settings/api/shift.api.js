import axiosClient from '../../../services/http/axiosClient';

export const shiftApi = {
  getShifts: async () => {
    const response = await axiosClient.get('/shifts');
    return response.data;
  },

  getShift: async (id) => {
    const response = await axiosClient.get(`/shifts/${id}`);
    return response.data;
  },

  createShift: async (payload) => {
    // expected payload: { name_en, start_time, end_time, break_minutes, duration }
    const response = await axiosClient.post('/shifts', payload);
    return response.data;
  },

  updateShift: async (id, payload) => {
    // expected payload: { name_en, start_time, end_time, break_minutes, duration }
    let response;
    try {
      response = await axiosClient.patch(`/shifts/${id}`, payload);
    } catch (error) {
      if (error?.response?.status !== 405) throw error;
      response = await axiosClient.put(`/shifts/${id}`, payload);
    }
    if (response.data?.status === false) throw new Error(response.data.message || 'Update failed');
    return response.data;
  },

  deleteShift: async (id) => {
    const response = await axiosClient.delete(`/shifts/${id}`);
    if (response.data?.status === false) throw new Error(response.data.message || 'Delete failed');
    return response.data;
  },
};
