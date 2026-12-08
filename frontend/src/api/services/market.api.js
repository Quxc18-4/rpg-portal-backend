import axiosClient from '../client/axiosClient';

export const marketApi = {
  getActiveAuctions(params = {}) {
    return axiosClient.get('/market/auctions', { params });
  },

  getAuctionHistory(params = {}) {
    return axiosClient.get('/market/auctions/history', { params });
  },

  getAuctionById(id) {
    return axiosClient.get(`/market/auctions/${encodeURIComponent(id)}`);
  },

  getMyTrades(params = {}) {
    return axiosClient.get('/market/trades/me', { params });
  },

  getAllTrades(params = {}) {
    return axiosClient.get('/market/trades', { params });
  },

  getTradeById(id) {
    return axiosClient.get(`/market/trades/${encodeURIComponent(id)}`);
  },

  getLicenses(params = {}) {
    return axiosClient.get('/market/licenses', { params });
  },

  getLicenseBettingPool(itemId) {
    return axiosClient.get(`/market/licenses/${encodeURIComponent(itemId)}/bets`);
  },

  placeLicenseBet(itemId, payload) {
    return axiosClient.post(`/market/licenses/${encodeURIComponent(itemId)}/bets`, payload);
  },
  getNpcLookupAccess() {
    return axiosClient.get('/market/npc-lookup/access');
  },

  searchNpcItems(params = {}) {
    return axiosClient.get('/market/npc-lookup', { params });
  },
};