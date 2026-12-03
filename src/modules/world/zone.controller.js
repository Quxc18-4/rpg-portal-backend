const fs = require('fs');
const path = require('path');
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

  async getMapConfig(req, res, next) {
    try {
      const tilesDir = process.env.WORLD_TILES_DIR
        ? path.resolve(process.cwd(), process.env.WORLD_TILES_DIR)
        : path.join(__dirname, '../../../public/world-tiles');

      const tileSize = Number(process.env.WORLD_TILE_SIZE) || 512;
      const maxZoom = Number(process.env.WORLD_MAX_ZOOM ?? 3);
      const renderedRadius = Number(process.env.WORLD_RENDER_RADIUS) || 30000;

      let availableWorlds = ['world'];
      if (fs.existsSync(tilesDir)) {
        const dirs = fs
          .readdirSync(tilesDir, { withFileTypes: true })
          .filter((dirent) => dirent.isDirectory())
          .map((dirent) => dirent.name);
        if (dirs.length > 0) {
          availableWorlds = dirs;
        }
      }

      return ApiResponse.success(
        res,
        {
          tileBaseUrl: '/world-tiles',
          tileSize,
          maxZoom,
          renderedRadius,
          bounds: {
            minX: -renderedRadius,
            maxX: renderedRadius,
            minZ: -renderedRadius,
            maxZ: renderedRadius,
          },
          availableWorlds,
        },
        'WORLD_MAP_CONFIG_SUCCESS'
      );
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ZoneController();