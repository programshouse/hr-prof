import axiosClient from '../../../services/http/axiosClient';

export const departmentApi = {
  getDepartments: async () => {
    const response = await axiosClient.get('/departments');
    return response.data;
  },

  createDepartment: async (payload) => {
    // expected payload: { name_en: string, ... }
    const response = await axiosClient.post('/departments', payload);
    return response.data;
  },

  updateDepartment: async (id, payload) => {
    // expected payload: { name_en: string, ... }
    let response;
    try {
      response = await axiosClient.put(`/departments/${id}`, payload);
    } catch (error) {
      if (error?.response?.status !== 405) throw error;
      response = await axiosClient.patch(`/departments/${id}`, payload);
    }
    if (response.data?.status === false) throw new Error(response.data.message || 'Update failed');
    return response.data;
  },

  deleteDepartment: async (id) => {
    const response = await axiosClient.delete(`/departments/${id}`);
    if (response.data?.status === false) throw new Error(response.data.message || 'Delete failed');
    return response.data;
  },
};
