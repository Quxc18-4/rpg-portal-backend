const express = require('express');
const router = express.Router();
const zoneController = require('./zone.controller');
const waystoneController = require('./waystone.controller');
const safezoneController = require('./safezone.controller');
const denController = require('./den.controller');
const ecosystemController = require('./ecosystem.controller');
const serverStatusController = require('../system/serverStatus.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');

router.get('/server-status', serverStatusController.getStatus);
router.get('/map-config', zoneController.getMapConfig);

router.get('/zones', requireAuth, zoneController.getZones);
router.get('/waystones', requireAuth, waystoneController.getWorldWaystones);
router.get('/safezones', requireAuth, safezoneController.getSafezones);
router.get('/dens', requireAuth, denController.getDens);
router.get('/ecosystems', requireAuth, ecosystemController.getEcosystems);

module.exports = router;