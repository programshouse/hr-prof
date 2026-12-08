import axiosClient from "@/services/http/axiosClient";

const normalizePosition = (payload) => ({
  // Preserve explicit nulls for optional fields; only legacy callers that
  // omit display names entirely receive the title fallback.
  display_name_en: payload.title_en,
  display_name_ar: payload.title_ar,
  ...payload,
});

export const positionApi = {
  getPositions: async () => {
    const response = await axiosClient.get('/positions');
    return response.data;
  },

  createPosition: async (payload) => {
    const response = await axiosClient.post('/positions', normalizePosition(payload));
    return response.data;
  },

  updatePosition: async (id, payload) => {
    const response = await axiosClient.put(`/positions/${id}`, normalizePosition(payload));
    return response.data;
  },

  deletePosition: async (id, payload) => {
    const response = await axiosClient.delete(`/positions/${id}`, { data: payload });
    return response.data;
  },
};
