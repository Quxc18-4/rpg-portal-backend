const zoneService = require('./zone.service');
const ApiResponse = require('../../utils/apiResponse.util');

class ZoneController {
  async getZones(req, res, next) {
    try {
      const data = await zoneService.getWorldZones(req.user);
      return ApiResponse.success(res, data, 'WORLD_ZONES_SUCCESS');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ZoneController();