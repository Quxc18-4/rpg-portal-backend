// src/modules/market/npcLookup.controller.js
const npcLookupService = require('./npcLookup.service');
const ApiResponse = require('../../utils/apiResponse.util');
const { resolveLang } = require('../../utils/language.util');

class NpcLookupController {
  async getLookupAccess(req, res, next) {
    try {
      const data = await npcLookupService.resolveVipAccess(req.user);
      return ApiResponse.success(res, data, 'NPC_LOOKUP_ACCESS_SUCCESS');
    } catch (error) {
      next(error);
    }
  }

  async searchNpcItems(req, res, next) {
    try {
      const lang = resolveLang(req);
      const data = await npcLookupService.searchNpcItems({
        query: req.query.q,
        user: req.user,
        lang,
      });
      return ApiResponse.success(res, data, 'NPC_LOOKUP_SUCCESS');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new NpcLookupController();