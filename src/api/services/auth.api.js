import axiosClient from '../client/axiosClient';

export const authApi = {
  register: (payload) => axiosClient.post('/auth/register', payload),
  
  login(credentials) {
    return axiosClient.post('/auth/login', credentials);
  },

  getMe() {
    return axiosClient.get('/auth/me');
  },
};