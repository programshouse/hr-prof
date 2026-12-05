import axiosClient from '@/services/http/axiosClient';

export const branchApi = {
  getBranches: async () => {
    const response = await axiosClient.get('/branches');
    return response.data;
  },

  // Used when opening the edit modal, so altitudes (floors) are loaded too.
  getBranch: async (id) => {
    const response = await axiosClient.get(`/branches/${id}`);
    return response.data;
  },

  createBranch: async (payload) => {
    // expected payload: { name_en: string, lat, lng, ... }
    const response = await axiosClient.post('/branches', payload);
    return response.data;
  },

  updateBranch: async (id, payload) => {
    // FIX: the backend update route is PATCH (see Hoppscotch collection), not PUT.
    // The backend also requires `lat` and `lng` on update.
    let response;
    try {
      response = await axiosClient.patch(`/branches/${id}`, payload);
    } catch (error) {
      if (error?.response?.status !== 405) throw error;
      response = await axiosClient.put(`/branches/${id}`, payload);
    }
    if (response.data?.status === false) throw new Error(response.data.message || 'Update failed');
    return response.data;
  },

  deleteBranch: async (id) => {
    const response = await axiosClient.delete(`/branches/${id}`);
    if (response.data?.status === false) throw new Error(response.data.message || 'Delete failed');
    return response.data;
  },
};
