const zoneRepo = require('./zone.repository');
const safezoneService = require('./safezone.service');
const PlayerAccount = require('../../models/PlayerAccount.model');

class ZoneService {
  async resolveVipIntelAccess(viewerUser) {
    if (!viewerUser) return false;
    if (viewerUser.role === 'ADMIN' || viewerUser.role === 'MODERATOR') {
      return true;
    }
    if (viewerUser.isVip) {
      return true;
    }
    if (viewerUser.uuid) {
      const account = await PlayerAccount.findById(viewerUser.uuid)
        .select('is_vip vip_expires_at')
        .lean();
      if (account) {
        const vipState = PlayerAccount.resolveAccountVipState(account);
        return Boolean(vipState.isVip);
      }
    }
    return false;
  }

  async getWorldZones(viewerUser = null) {
    const [rawZones, { safezones }, canViewLowStages] = await Promise.all([
      zoneRepo.getAllActiveZones(),
      safezoneService.getAllSafezones(),
      this.resolveVipIntelAccess(viewerUser),
    ]);

    const now = Date.now();
    let hiddenLowStageCount = 0;
    const visibleZones = [];

    for (const z of rawZones) {
      const growthStage = Number(z.growth_stage ?? 1);
      const isLowStage = growthStage <= 2;

      if (isLowStage && !canViewLowStages) {
        hiddenLowStageCount += 1;
        continue;
      }

      const loc = z.center_location || {};
      const world = loc.world || 'world';
      const x = Math.round(Number(loc.x ?? 0) * 10) / 10;
      const y = Math.round(Number(loc.y ?? 64) * 10) / 10;
      const zCoord = Math.round(Number(loc.z ?? 0) * 10) / 10;

      const deadUntilMs = Number(z.dead_until ?? 0);
      const isDeadZone = String(z.state || '').toUpperCase() === 'DEAD_ZONE';
      const deadRemainingMs =
        isDeadZone && deadUntilMs > now ? Math.max(0, deadUntilMs - now) : 0;

      const distanceFromMainCity = safezoneService.getShortestDistanceToMainSafezone(
        world,
        x,
        zCoord,
        safezones
      );

      visibleZones.push({
        id: String(z._id),
        configId: z.zone_config_id || 'unknown_zone',
        displayName: safezoneService.formatMinecraftName(z.zone_config_id || z._id),
        familyId: z.family_id || null,
        familyName: z.family_id ? safezoneService.formatMinecraftName(z.family_id) : null,
        world,
        layer: y < 50 ? 'UNDERGROUND' : 'SURFACE',
        coordinates: { x, y, z: zCoord },
        distanceFromMainCity,
        radius: Number(z.radius ?? 100),
        level: Number(z.level ?? 1),
        state: z.state || 'GROWING',
        growthStage,
        vipExclusive: isLowStage,
        progress: {
          killed: Number(z.mobs_killed ?? 0),
          objective: Number(z.kill_objective ?? 100),
        },
        deadUntil: deadUntilMs,
        deadRemainingMs,
        hasActiveBoss: Boolean(z.boss_uuid && String(z.boss_uuid).trim() !== ''),
        lastAttackedTime: Number(z.last_attacked_time ?? 0),
      });
    }

    return {
      isVipIntelUnlocked: canViewLowStages,
      totalVisible: visibleZones.length,
      hiddenLowStageCount,
      zones: visibleZones,
    };
  }
}

module.exports = new ZoneService();