import axiosClient from '../client/axiosClient';

export const shopApi = {
  getPackages() {
    return axiosClient.get('/shop/packages');
  },

  purchaseVipWithGold() {
    return axiosClient.post('/shop/vip/purchase-gold');
  },

  createOrder(payload) {
    return axiosClient.post('/shop/orders', payload);
  },

  getMyOrders() {
    return axiosClient.get('/shop/orders/me');
  },

  getAllOrdersAdmin(params = {}) {
    return axiosClient.get('/shop/admin/orders', { params });
  },

  approveOrderAdmin(orderCode, payload = {}) {
    return axiosClient.post(
      `/shop/admin/orders/${encodeURIComponent(orderCode)}/approve`,
      payload
    );
  },
  getRevenueStatsAdmin() {
    return axiosClient.get('/shop/admin/revenue');
  },
};