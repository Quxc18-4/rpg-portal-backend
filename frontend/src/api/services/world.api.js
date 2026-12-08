import axiosClient from '../client/axiosClient';

export const worldApi = {
  getSafezones() {
    return axiosClient.get('/world/safezones');
  },

  getZones() {
    return axiosClient.get('/world/zones');
  },

  getDens() {
    return axiosClient.get('/world/dens');
  },

  getEcosystems() {
    return axiosClient.get('/world/ecosystems');
  },

  getWaystones() {
    return axiosClient.get('/world/waystones');
  },

  getServerStatus() {
    return axiosClient.get('/world/server-status');
  },

  getMapConfig() {
    return axiosClient.get('/world/map-config');
  },
};