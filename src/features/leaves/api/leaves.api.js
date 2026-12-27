// src/features/leaves/api/leaves.api.js
import axiosClient from '@/services/http/axiosClient';
import { useAuthStore } from '@/services/auth/auth.store';

// Resolve at request time: employee login uses portal routes, HR retains its own routes.
const leaveEndpoint = () =>
  useAuthStore.getState()?.authSource === 'employee-login'
    ? '/portal/leaves'
    : '/leaves';

export const leavesApi = {
  getLeaves: async (params) => {
    const response = await axiosClient.get(leaveEndpoint(), { params });
    return response.data;
  },

  getLeave: async (id) => {
    const response = await axiosClient.get(`/leaves/${id}`);
    return response.data;
  },

  getLeaveSummary: async () => {
    const response = await axiosClient.get('/leaves-summary');
    return response.data;
  },

  createLeave: async (values) => {
    const response = await axiosClient.post(leaveEndpoint(), values);
    return response.data;
  },

  updateLeave: async ({ id, values }) => {
    const response = await axiosClient.patch(`${leaveEndpoint()}/${id}`, values);
    return response.data;
  },

  
  deleteLeave: async (id) => {
    const response = await axiosClient.delete(`${leaveEndpoint()}/${id}`);
    return response.data;
  },
};
