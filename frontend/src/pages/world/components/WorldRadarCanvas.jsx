import { useEffect, useRef, useState } from 'react';
import { getTerritoryRadius } from '../../../utils/worldLocalization.util';

const MIN_ZOOM = 0.02;
const MAX_ZOOM = 4.0;
const DEN_SUPPRESSION_RADIUS = 150;
const DEFAULT_WAYSTONE_RADIUS = 50;

const STAGE_PALETTE = {
  1: {
    fill: 'rgba(255, 255, 255, 0.72)',
    dot: 'rgba(71, 85, 105, 0.45)',
    stroke: '#64748B',
    text: '#334155',
  },
  2: {
    fill: 'rgba(22, 163, 74, 0.15)',
    dot: 'rgba(22, 163, 74, 0.48)',
    stroke: '#16A34A',
    text: '#15803D',
  },
  3: {
    fill: 'rgba(37, 99, 235, 0.15)',
    dot: 'rgba(37, 99, 235, 0.48)',
    stroke: '#2563EB',
    text: '#1D4ED8',
  },
  4: {
    fill: 'rgba(124, 58, 237, 0.16)',
    dot: 'rgba(124, 58, 237, 0.50)',
    stroke: '#7C3AED',
    text: '#6D28D9',
  },
};

function resolveSquaremapTileZoom(cameraZoom, maxZoom = 3) {
  let targetZoom = 0;
  if (cameraZoom >= 0.45) targetZoom = 3;
  else if (cameraZoom >= 0.22) targetZoom = 2;
  else if (cameraZoom >= 0.11) targetZoom = 1;
  return Math.min(maxZoom, Math.max(0, targetZoom));
}

function getNiceGridStep(zoom) {
  const targetPx = 110;
  const rawBlocks = targetPx / zoom;
  const steps = [16, 32, 64, 100, 128, 250, 500, 1000, 2000, 5000, 10000];
  for (const s of steps) {
    if (s >= rawBlocks) return s;
  }
  return 10000;
}

function createDiagonalHatchPattern(ctx, strokeStyle = 'rgba(20, 20, 22, 0.34)') {
  const tile = document.createElement('canvas');
  tile.width = 10;
  tile.height = 10;
  const tCtx = tile.getContext('2d');
  if (!tCtx) return null;

  tCtx.strokeStyle = strokeStyle;
  tCtx.lineWidth = 1.25;
  tCtx.beginPath();
  tCtx.moveTo(-2, 10);
  tCtx.lineTo(10, -2);
  tCtx.moveTo(0, 12);
  tCtx.lineTo(12, 0);
  tCtx.stroke();

  return ctx.createPattern(tile, 'repeat');
}

function createDotMatrixPattern(ctx, dotColor) {
  const tile = document.createElement('canvas');
  tile.width = 10;
  tile.height = 10;
  const tCtx = tile.getContext('2d');
  if (!tCtx) return null;

  tCtx.fillStyle = dotColor;
  tCtx.fillRect(2, 2, 2, 2);
  tCtx.fillRect(7, 7, 2, 2);

  return ctx.createPattern(tile, 'repeat');
}

function drawCenteredLabel(ctx, text, x, y, textColor) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(244, 243, 239, 0.94)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = textColor;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawTacticalLockReticle(ctx, sx, sy, size = 14) {
  const arm = 6;
  ctx.save();
  ctx.strokeStyle = '#141416';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - size, sy - size + arm);
  ctx.lineTo(sx - size, sy - size);
  ctx.lineTo(sx - size + arm, sy - size);
  ctx.moveTo(sx + size - arm, sy - size);
  ctx.lineTo(sx + size, sy - size);
  ctx.lineTo(sx + size, sy - size + arm);
  ctx.moveTo(sx + size, sy + size - arm);
  ctx.lineTo(sx + size, sy + size);
  ctx.lineTo(sx + size - arm, sy + size);
  ctx.moveTo(sx - size + arm, sy + size);
  ctx.lineTo(sx - size, sy + size);
  ctx.lineTo(sx - size, sy + size - arm);
  ctx.stroke();
  ctx.restore();
}

export default function WorldRadarCanvas({
  world = 'world',
  tileVersion = 0,
  mapConfig,
  safezones = [],
  zones = [],
  dens = [],
  waystones = [],
  selectedEntity,
  onSelectEntity,
  focusTarget,
  isFullscreen = false,
  onToggleFullscreen,
  lang = 'vi',
}) {
  const tileBaseUrl =
    mapConfig?.tileBaseUrl || import.meta.env.VITE_WORLD_TILES_URL || '/world-tiles';
  const tileSize = Number(mapConfig?.tileSize || import.meta.env.VITE_WORLD_TILE_SIZE || 512);
  const maxTileZoom = Number(mapConfig?.maxZoom ?? import.meta.env.VITE_WORLD_MAX_ZOOM ?? 3);
  const renderedRadius = Number(
    mapConfig?.renderedRadius || import.meta.env.VITE_WORLD_RENDER_RADIUS || 30000
  );

  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const toolbarRef = useRef(null);
  const offscreenRef = useRef(null);
  const animRef = useRef(null);
  const tileCacheRef = useRef(new Map());
  const lastTileVersionRef = useRef(tileVersion);
  const dragRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originZ: 0,
    moved: false,
  });

  const [camera, setCamera] = useState({ x: 0, z: 0, zoom: 0.25 });
  const [isDragging, setIsDragging] = useState(false);
  const [hoverCoords, setHoverCoords] = useState({ x: 0, z: 0 });
  const [hoveredPin, setHoveredPin] = useState(null);
  const [canvasSize, setCanvasSize] = useState({ width: 960, height: 640 });

  const [showTerrain, setShowTerrain] = useState(true);
  const [terrainOpacity, setTerrainOpacity] = useState(0.65);
  const [tileRenderTick, setTileRenderTick] = useState(0);

  const viewStateRef = useRef({ camera, canvasSize });
  useEffect(() => {
    viewStateRef.current = { camera, canvasSize };
  }, [camera, canvasSize]);

  const cancelCameraAnimation = () => {
    if (animRef.current !== null) {
      window.cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  };

  const animateCameraTo = (target, duration = 220) => {
    cancelCameraAnimation();
    const startCam = viewStateRef.current.camera;
    const endX = target.x !== undefined ? target.x : startCam.x;
    const endZ = target.z !== undefined ? target.z : startCam.z;
    const endZoom =
      target.zoom !== undefined
        ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(target.zoom.toFixed(4))))
        : startCam.zoom;

    if (
      Math.abs(endX - startCam.x) < 0.5 &&
      Math.abs(endZ - startCam.z) < 0.5 &&
      Math.abs(endZoom - startCam.zoom) < 0.001
    ) {
      setCamera({ x: Math.round(endX), z: Math.round(endZ), zoom: endZoom });
      return;
    }

    const startTime = performance.now();
    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 3);

      setCamera({
        x: Math.round(startCam.x + (endX - startCam.x) * ease),
        z: Math.round(startCam.z + (endZ - startCam.z) * ease),
        zoom: Number((startCam.zoom + (endZoom - startCam.zoom) * ease).toFixed(4)),
      });

      if (t < 1) {
        animRef.current = window.requestAnimationFrame(step);
      } else {
        animRef.current = null;
      }
    };

    animRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => cancelCameraAnimation();
  }, []);

  useEffect(() => {
    if (!focusTarget || typeof focusTarget.x !== 'number' || typeof focusTarget.z !== 'number') {
      return;
    }
    const currentZoom = viewStateRef.current.camera.zoom;
    animateCameraTo(
      {
        x: focusTarget.x,
        z: focusTarget.z,
        zoom: currentZoom < 0.55 ? 0.55 : currentZoom,
      },
      240
    );
  }, [focusTarget]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const updateSize = (rectWidth) => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(340, Math.floor(rectWidth || rect.width));
      const toolbarH = toolbarRef.current?.offsetHeight || 38;
      const bottomPad = isFullscreen ? 14 : 20;
      const availableH = window.innerHeight - rect.top - toolbarH - bottomPad;
      const h = Math.max(460, Math.floor(availableH));

      setCanvasSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };

    const rafId = window.requestAnimationFrame(() => updateSize());
    const handleWindowResize = () => updateSize();
    window.addEventListener('resize', handleWindowResize);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width);
      }
    });
    observer.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleWindowResize);
      observer.disconnect();
    };
  }, [isFullscreen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      cancelCameraAnimation();

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const { camera: cam, canvasSize: size } = viewStateRef.current;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Number((cam.zoom * factor).toFixed(4)))
      );
      if (nextZoom === cam.zoom) return;

      const wx = cam.x + (sx - size.width / 2) / cam.zoom;
      const wz = cam.z + (sy - size.height / 2) / cam.zoom;

      setCamera({
        x: Math.round(wx - (sx - size.width / 2) / nextZoom),
        z: Math.round(wz - (sy - size.height / 2) / nextZoom),
        zoom: nextZoom,
      });
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  const worldToScreen = (wx, wz, cam = camera, size = canvasSize) => ({
    sx: size.width / 2 + (wx - cam.x) * cam.zoom,
    sy: size.height / 2 + (wz - cam.z) * cam.zoom,
  });

  const screenToWorld = (sx, sy, cam = camera, size = canvasSize) => ({
    wx: Math.round(cam.x + (sx - size.width / 2) / cam.zoom),
    wz: Math.round(cam.z + (sy - size.height / 2) / cam.zoom),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = canvasSize;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const offCanvas = offscreenRef.current;
    offCanvas.width = width * dpr;
    offCanvas.height = height * dpr;
    const offCtx = offCanvas.getContext('2d');
    offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hatchPattern = createDiagonalHatchPattern(offCtx, 'rgba(20, 20, 22, 0.36)');
    const deadDotPattern = createDotMatrixPattern(offCtx, 'rgba(82, 82, 91, 0.42)');
    const stageDotPatterns = {
      1: createDotMatrixPattern(offCtx, STAGE_PALETTE[1].dot),
      2: createDotMatrixPattern(offCtx, STAGE_PALETTE[2].dot),
      3: createDotMatrixPattern(offCtx, STAGE_PALETTE[3].dot),
      4: createDotMatrixPattern(offCtx, STAGE_PALETTE[4].dot),
    };

    const { x: camX, z: camZ, zoom } = camera;

    ctx.fillStyle = '#F4F3EF';
    ctx.fillRect(0, 0, width, height);

    const minWorldX = camX - width / (2 * zoom);
    const maxWorldX = camX + width / (2 * zoom);
    const minWorldZ = camZ - height / (2 * zoom);
    const maxWorldZ = camZ + height / (2 * zoom);

    if (lastTileVersionRef.current !== tileVersion) {
      tileCacheRef.current.clear();
      lastTileVersionRef.current = tileVersion;
    }

    // Lớp bản đồ địa hình PNG từ Squaremap (khớp tọa độ X/Z, giới hạn trong ±renderedRadius)
    let hasRenderedTiles = false;
    if (showTerrain) {
      const tileZoom = resolveSquaremapTileZoom(zoom, maxTileZoom);
      const scaleFactor = Math.pow(2, maxTileZoom - tileZoom);
      const blocksPerTile = tileSize * scaleFactor;

      const clampedMinX = Math.max(-renderedRadius, minWorldX);
      const clampedMaxX = Math.min(renderedRadius, maxWorldX);
      const clampedMinZ = Math.max(-renderedRadius, minWorldZ);
      const clampedMaxZ = Math.min(renderedRadius, maxWorldZ);

      if (clampedMinX <= clampedMaxX && clampedMinZ <= clampedMaxZ) {
        const minTileX = Math.floor(clampedMinX / blocksPerTile);
        const maxTileX = Math.floor(clampedMaxX / blocksPerTile);
        const minTileZ = Math.floor(clampedMinZ / blocksPerTile);
        const maxTileZ = Math.floor(clampedMaxZ / blocksPerTile);

        ctx.save();
        ctx.globalAlpha = terrainOpacity;
        ctx.imageSmoothingEnabled = zoom < 1;

        for (let tx = minTileX; tx <= maxTileX; tx += 1) {
          for (let tz = minTileZ; tz <= maxTileZ; tz += 1) {
            const cacheKey = `${tileBaseUrl}/${world}/${tileZoom}/${tx}_${tz}`;
            const cached = tileCacheRef.current.get(cacheKey);

            if (cached === 'ERROR') continue;

            if (!cached) {
              tileCacheRef.current.set(cacheKey, 'LOADING');
              const img = new Image();
              const versionSuffix = tileVersion > 0 ? `?v=${tileVersion}` : '';
              img.src = `${tileBaseUrl}/${world}/${tileZoom}/${tx}_${tz}.png${versionSuffix}`;
              img.onload = () => {
                tileCacheRef.current.set(cacheKey, img);
                setTileRenderTick((t) => t + 1);
              };
              img.onerror = () => {
                tileCacheRef.current.set(cacheKey, 'ERROR');
              };
              continue;
            }

            if (cached instanceof HTMLImageElement && cached.complete && cached.naturalWidth > 0) {
              const tileWorldX = tx * blocksPerTile;
              const tileWorldZ = tz * blocksPerTile;
              const { sx, sy } = worldToScreen(tileWorldX, tileWorldZ);
              const tileScreenSize = blocksPerTile * zoom;

              ctx.drawImage(cached, sx, sy, tileScreenSize + 0.5, tileScreenSize + 0.5);
              hasRenderedTiles = true;
            }
          }
        }
        ctx.restore();
      }
    }

    const gridStep = getNiceGridStep(zoom);
    const startGridX = Math.floor(minWorldX / gridStep) * gridStep;
    const startGridZ = Math.floor(minWorldZ / gridStep) * gridStep;

    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';

    for (let gx = startGridX; gx <= maxWorldX; gx += gridStep) {
      const { sx } = worldToScreen(gx, 0);
      ctx.strokeStyle =
        gx === 0
          ? '#18181B'
          : hasRenderedTiles
          ? 'rgba(24, 24, 27, 0.24)'
          : '#DCD9D0';
      ctx.beginPath();
      ctx.moveTo(Math.round(sx) + 0.5, 0);
      ctx.lineTo(Math.round(sx) + 0.5, height);
      ctx.stroke();

      if (sx > 24 && sx < width - 36) {
        const label = `X:${gx}`;
        if (hasRenderedTiles) {
          const wLabel = ctx.measureText(label).width + 6;
          ctx.fillStyle = 'rgba(244, 243, 239, 0.85)';
          ctx.fillRect(sx + 2, 2, wLabel, 13);
        }
        ctx.fillStyle = gx === 0 ? '#141416' : '#71717A';
        ctx.fillText(label, sx + 3, 12);
      }
    }

    for (let gz = startGridZ; gz <= maxWorldZ; gz += gridStep) {
      const { sy } = worldToScreen(0, gz);
      ctx.strokeStyle =
        gz === 0
          ? '#18181B'
          : hasRenderedTiles
          ? 'rgba(24, 24, 27, 0.24)'
          : '#DCD9D0';
      ctx.beginPath();
      ctx.moveTo(0, Math.round(sy) + 0.5);
      ctx.lineTo(width, Math.round(sy) + 0.5);
      ctx.stroke();

      if (sy > 22 && sy < height - 12) {
        const label = `Z:${gz}`;
        if (hasRenderedTiles) {
          const wLabel = ctx.measureText(label).width + 6;
          ctx.fillStyle = 'rgba(244, 243, 239, 0.85)';
          ctx.fillRect(2, sy - 13, wLabel, 13);
        }
        ctx.fillStyle = gz === 0 ? '#141416' : '#71717A';
        ctx.fillText(label, 4, sy - 3);
      }
    }

    const rank1Safezones = safezones.map((sz) => {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const radiusBlocks = getTerritoryRadius(sz, 'SAFEZONE');
      return { raw: sz, sx, sy, rPx: Math.max(8, radiusBlocks * zoom) };
    });

    const rank2Waystones = waystones
      .filter((ws) => Boolean(ws.coordinates))
      .map((ws) => {
        const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
        const radiusBlocks = getTerritoryRadius(ws, 'WAYSTONE');
        return { raw: ws, sx, sy, rPx: Math.max(8, radiusBlocks * zoom) };
      });

    const rank3Dens = dens.map((den) => {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      return { raw: den, sx, sy, rPx: Math.max(10, DEN_SUPPRESSION_RADIUS * zoom) };
    });

    const rank4Zones = zones.map((z) => {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const radiusBlocks = getTerritoryRadius(z, 'ZONE');
      return { raw: z, sx, sy, rPx: Math.max(10, radiusBlocks * zoom) };
    });

    const drawTerritoryWithOverrides = (
      circle,
      higherCircles,
      {
        fillStyle,
        strokeStyle,
        lineDash = [],
        isSelected = false,
        secondaryRingColor = null,
        secondaryRingDash = [],
        secondaryRingOffset = 3,
      }
    ) => {
      offCtx.save();
      offCtx.globalCompositeOperation = 'source-over';
      offCtx.clearRect(0, 0, width, height);
      offCtx.fillStyle = fillStyle;
      offCtx.beginPath();
      offCtx.arc(circle.sx, circle.sy, circle.rPx, 0, Math.PI * 2);
      offCtx.fill();

      if (higherCircles.length > 0) {
        offCtx.globalCompositeOperation = 'destination-out';
        offCtx.fillStyle = '#000000';
        for (const h of higherCircles) {
          offCtx.beginPath();
          offCtx.arc(h.sx, h.sy, h.rPx, 0, Math.PI * 2);
          offCtx.fill();
        }
      }
      offCtx.restore();
      ctx.drawImage(offCanvas, 0, 0, width, height);

      if (higherCircles.length > 0 && hatchPattern) {
        offCtx.save();
        offCtx.globalCompositeOperation = 'source-over';
        offCtx.clearRect(0, 0, width, height);
        offCtx.fillStyle = '#000000';
        for (const h of higherCircles) {
          offCtx.beginPath();
          offCtx.arc(h.sx, h.sy, h.rPx, 0, Math.PI * 2);
          offCtx.fill();
        }

        offCtx.globalCompositeOperation = 'source-in';
        offCtx.fillStyle = hatchPattern;
        offCtx.beginPath();
        offCtx.arc(circle.sx, circle.sy, circle.rPx, 0, Math.PI * 2);
        offCtx.fill();
        offCtx.restore();
        ctx.drawImage(offCanvas, 0, 0, width, height);
      }

      ctx.save();
      ctx.setLineDash(lineDash);
      ctx.lineWidth = isSelected ? 2.5 : 1.75;
      ctx.strokeStyle = isSelected ? '#141416' : strokeStyle;
      ctx.beginPath();
      ctx.arc(circle.sx, circle.sy, circle.rPx, 0, Math.PI * 2);
      ctx.stroke();

      if (secondaryRingColor && circle.rPx + secondaryRingOffset > 6) {
        ctx.setLineDash(secondaryRingDash);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = secondaryRingColor;
        ctx.beginPath();
        ctx.arc(circle.sx, circle.sy, circle.rPx + secondaryRingOffset, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const higherThanZones = [...rank1Safezones, ...rank2Waystones, ...rank3Dens];
    for (const item of rank4Zones) {
      const z = item.raw;
      const isDead = z.state === 'DEAD_ZONE';
      const isCave = z.layer === 'UNDERGROUND';
      const isSelected = selectedEntity?.kind === 'ZONE' && selectedEntity?.id === z.id;
      const stage = Math.min(4, Math.max(1, Number(z.growthStage || 1)));
      const palette = STAGE_PALETTE[stage] || STAGE_PALETTE[1];

      const strokeStyle = isDead ? '#52525B' : palette.stroke;
      const dotPattern = isDead ? deadDotPattern : stageDotPatterns[stage];
      const fillStyle = isCave
        ? dotPattern || 'rgba(100, 116, 139, 0.14)'
        : isDead
        ? 'rgba(82, 82, 91, 0.12)'
        : palette.fill;

      drawTerritoryWithOverrides(item, higherThanZones, {
        fillStyle,
        strokeStyle,
        lineDash: isDead ? [2, 4] : isCave ? [6, 4] : [],
        isSelected,
        secondaryRingColor: isCave ? strokeStyle : null,
        secondaryRingDash: isCave ? [3, 4] : [],
        secondaryRingOffset: -4,
      });

      if (isCave) {
        ctx.fillStyle = '#F4F3EF';
        ctx.fillRect(item.sx - 4, item.sy - 4, 8, 8);
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1.75;
        ctx.strokeRect(item.sx - 4, item.sy - 4, 8, 8);
      } else {
        ctx.fillStyle = strokeStyle;
        ctx.fillRect(item.sx - 3.5, item.sy - 3.5, 7, 7);
        if (stage === 1 && !isDead) {
          ctx.strokeStyle = '#141416';
          ctx.lineWidth = 1;
          ctx.strokeRect(item.sx - 3.5, item.sy - 3.5, 7, 7);
        }
      }

      if (zoom >= 0.14 || isSelected) {
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        const stagePrefix = lang === 'vi' ? `GĐ${stage}` : `S${stage}`;
        const compactLabel =
          zoom >= 0.75
            ? `${stagePrefix} Lv.${z.level} • ${z.localizedName || z.displayName}`
            : `${stagePrefix} • Lv.${z.level}`;

        const labelY = isCave ? item.sy + 14 : item.sy - 11;
        drawCenteredLabel(ctx, compactLabel, item.sx, labelY, isDead ? '#52525B' : palette.text);
      }
    }

    const higherThanDens = [...rank1Safezones, ...rank2Waystones];
    for (const item of rank3Dens) {
      const den = item.raw;
      const isRift = Boolean(den.isRift) || (den.coordinates?.y ?? 64) < 50;
      const isSelected = selectedEntity?.kind === 'DEN' && selectedEntity?.id === den.id;

      drawTerritoryWithOverrides(item, higherThanDens, {
        fillStyle: 'rgba(220, 38, 38, 0.14)',
        strokeStyle: '#DC2626',
        lineDash: isRift ? [6, 4] : [],
        isSelected,
      });

      ctx.beginPath();
      if (isRift) {
        ctx.moveTo(item.sx - 6, item.sy - 5);
        ctx.lineTo(item.sx + 6, item.sy - 5);
        ctx.lineTo(item.sx, item.sy + 7);
      } else {
        ctx.moveTo(item.sx, item.sy - 7);
        ctx.lineTo(item.sx + 6, item.sy + 5);
        ctx.lineTo(item.sx - 6, item.sy + 5);
      }
      ctx.closePath();
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = '#141416';
      ctx.stroke();

      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      const denKindText = isRift
        ? lang === 'vi'
          ? 'RÃNH NỨT'
          : 'RIFT'
        : lang === 'vi'
        ? 'Ổ QUÁI'
        : 'DEN';
      const denLabel =
        zoom >= 0.75
          ? `${denKindText} Lv.${den.level} • ${den.localizedMob || den.mobType || ''}`
          : `${denKindText} • Lv.${den.level}`;
      drawCenteredLabel(ctx, denLabel, item.sx, isRift ? item.sy + 14 : item.sy - 12, '#B91C1C');
    }

    for (const item of rank2Waystones) {
      const ws = item.raw;
      const isSelected = selectedEntity?.kind === 'WAYSTONE' && selectedEntity?.id === ws.id;
      const hasBlockProt = Boolean(ws.blockProtection?.current);

      drawTerritoryWithOverrides(item, rank1Safezones, {
        fillStyle: 'rgba(2, 132, 199, 0.14)',
        strokeStyle: '#0284C7',
        lineDash: hasBlockProt ? [] : [5, 3],
        isSelected,
        secondaryRingColor: hasBlockProt ? '#0369A1' : null,
        secondaryRingDash: [],
        secondaryRingOffset: 3,
      });

      ctx.save();
      ctx.translate(item.sx, item.sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ws.accessLevel === 'PRIVATE' ? '#0369A1' : '#0EA5E9';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = '#141416';
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();

      if (zoom >= 0.25 || isSelected) {
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        const wsTag =
          ws.accessLevel === 'PRIVATE'
            ? lang === 'vi'
              ? '[TRỤ-RIÊNG]'
              : '[WS-PVT]'
            : lang === 'vi'
            ? '[TRỤ]'
            : '[WS]';
        drawCenteredLabel(
          ctx,
          `${wsTag} ${ws.customName || ws.waystoneId}`,
          item.sx,
          item.sy - 12,
          '#0369A1'
        );
      }
    }

    for (const item of rank1Safezones) {
      const sz = item.raw;
      const isSelected = selectedEntity?.kind === 'SAFEZONE' && selectedEntity?.id === sz.id;

      ctx.save();
      ctx.fillStyle = sz.isOutpost ? 'rgba(234, 179, 8, 0.18)' : 'rgba(234, 179, 8, 0.26)';
      ctx.beginPath();
      ctx.arc(item.sx, item.sy, item.rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeStyle = isSelected ? '#141416' : '#CA8A04';
      ctx.stroke();

      if (!sz.isOutpost && item.rPx > 14) {
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = 'rgba(161, 98, 7, 0.65)';
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, item.rPx - 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#CA8A04';
      ctx.fillRect(item.sx - 4.5, item.sy - 4.5, 9, 9);
      ctx.strokeStyle = '#141416';
      ctx.lineWidth = 1;
      ctx.strokeRect(item.sx - 4.5, item.sy - 4.5, 9, 9);

      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      const szTag = sz.isOutpost
        ? lang === 'vi'
          ? '[TIỀN ĐỒN]'
          : '[OUTPOST]'
        : lang === 'vi'
        ? '[THÀNH CHÍNH]'
        : '[TOWN]';
      drawCenteredLabel(
        ctx,
        `${szTag} ${sz.displayName}`,
        item.sx,
        item.sy - 13,
        '#A16207'
      );
    }

    if (selectedEntity?.coordinates) {
      const { sx, sy } = worldToScreen(selectedEntity.coordinates.x, selectedEntity.coordinates.z);
      drawTacticalLockReticle(ctx, sx, sy, 15);
    }

    if (hoveredPin?.coordinates) {
      const { sx, sy } = worldToScreen(hoveredPin.coordinates.x, hoveredPin.coordinates.z);
      ctx.save();
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx - 10, sy - 10, 20, 20);
      ctx.restore();

      const title =
        hoveredPin.localizedName ||
        hoveredPin.localizedMob ||
        hoveredPin.displayName ||
        hoveredPin.customName ||
        hoveredPin.id;
      const stagePrefix = lang === 'vi' ? 'GĐ' : 'S';
      const denKindText = hoveredPin.isRift
        ? lang === 'vi'
          ? 'RÃNH NỨT'
          : 'RIFT'
        : lang === 'vi'
        ? 'Ổ QUÁI'
        : 'DEN';
      const badgeText =
        hoveredPin.kind === 'ZONE'
          ? `[${stagePrefix}${hoveredPin.growthStage} • Lv.${hoveredPin.level} • ${getTerritoryRadius(hoveredPin, 'ZONE')}m] ${title}`
          : hoveredPin.kind === 'DEN'
          ? `[${denKindText} • Lv.${hoveredPin.level} • 150m] ${title}`
          : title;

      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      const textWidth = ctx.measureText(badgeText).width;
      const boxW = textWidth + 14;
      const boxH = 20;
      const boxX = Math.min(width - boxW - 6, Math.max(6, sx - boxW / 2));
      const boxY = Math.max(6, sy - 34);

      ctx.fillStyle = '#141416';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(badgeText, boxX + 7, boxY + 14);
    }
  }, [
    world,
    tileVersion,
    tileRenderTick,
    tileBaseUrl,
    tileSize,
    maxTileZoom,
    renderedRadius,
    showTerrain,
    terrainOpacity,
    camera,
    canvasSize,
    safezones,
    zones,
    dens,
    waystones,
    selectedEntity,
    hoveredPin,
    lang,
  ]);

  const findPinNearPoint = (px, py) => {
    const hits = [];
    for (const sz of safezones) {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 14) hits.push({ priority: 1, dist, entity: { ...sz, kind: 'SAFEZONE' } });
    }
    for (const ws of waystones) {
      if (!ws.coordinates) continue;
      const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 14) hits.push({ priority: 2, dist, entity: { ...ws, kind: 'WAYSTONE' } });
    }
    for (const den of dens) {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 15) hits.push({ priority: 3, dist, entity: { ...den, kind: 'DEN' } });
    }
    for (const z of zones) {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 14) hits.push({ priority: 4, dist, entity: { ...z, kind: 'ZONE' } });
    }
    if (hits.length === 0) return null;
    hits.sort((a, b) => a.priority - b.priority || a.dist - b.dist);
    return hits[0].entity;
  };

  const handleMouseDown = (e) => {
    cancelCameraAnimation();
    setIsDragging(true);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: camera.x,
      originZ: camera.z,
      moved: false,
    };
  };

  const handleMouseMove = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const { wx, wz } = screenToWorld(sx, sy);
      setHoverCoords({ x: wx, z: wz });

      if (!dragRef.current.dragging) {
        setHoveredPin(findPinNearPoint(sx, sy));
      }
    }

    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.moved = true;
    }
    setCamera((prev) => ({
      ...prev,
      x: Math.round(dragRef.current.originX - dx / prev.zoom),
      z: Math.round(dragRef.current.originZ - dy / prev.zoom),
    }));
  };

  const handleMouseUp = (e) => {
    const wasDragging = dragRef.current.dragging && dragRef.current.moved;
    dragRef.current.dragging = false;
    setIsDragging(false);
    if (wasDragging) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const candidates = [];
    for (const sz of safezones) {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, getTerritoryRadius(sz, 'SAFEZONE') * camera.zoom);
      if (dist <= 14) candidates.push({ priority: 1, dist, entity: { ...sz, kind: 'SAFEZONE' } });
      else if (dist <= rPx) candidates.push({ priority: 11, dist, entity: { ...sz, kind: 'SAFEZONE' } });
    }
    for (const ws of waystones) {
      if (!ws.coordinates) continue;
      const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, (ws.radius || DEFAULT_WAYSTONE_RADIUS) * camera.zoom);
      if (dist <= 14) candidates.push({ priority: 2, dist, entity: { ...ws, kind: 'WAYSTONE' } });
      else if (dist <= rPx) candidates.push({ priority: 12, dist, entity: { ...ws, kind: 'WAYSTONE' } });
    }
    for (const den of dens) {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(14, DEN_SUPPRESSION_RADIUS * camera.zoom);
      if (dist <= 15) candidates.push({ priority: 3, dist, entity: { ...den, kind: 'DEN' } });
      else if (dist <= rPx) candidates.push({ priority: 13, dist, entity: { ...den, kind: 'DEN' } });
    }
    for (const z of zones) {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, getTerritoryRadius(z, 'ZONE') * camera.zoom);
      if (dist <= 14) candidates.push({ priority: 4, dist, entity: { ...z, kind: 'ZONE' } });
      else if (dist <= rPx) candidates.push({ priority: 14, dist, entity: { ...z, kind: 'ZONE' } });
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.priority - b.priority || a.dist - b.dist);
      onSelectEntity?.(candidates[0].entity);
    }
  };

  const applyButtonZoom = (multiplier) => {
    const current = viewStateRef.current.camera;
    animateCameraTo({ zoom: current.zoom * multiplier }, 170);
  };

  const scaleBlocks = Math.round(100 / camera.zoom);
  const canvasCursorClass = isDragging
    ? 'cursor-grabbing'
    : hoveredPin
    ? 'cursor-pointer'
    : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      className="rounded-none border-2 border-border-strong bg-surface font-mono text-xs"
    >
      {/* Thanh điều khiển Radar gọn 1 tầng duy nhất */}
      <div
        ref={toolbarRef}
        className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border-strong bg-subheader px-2.5 py-1.5 lg:flex-nowrap"
      >
        <div className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums whitespace-nowrap">
          <span className="font-bold text-ink-primary">
            [X={hoverCoords.x}, Z={hoverCoords.z}]
          </span>
          <span className="text-ink-secondary">
            |{' '}
            <strong className="text-accent-emerald">
              {Math.abs(camera.zoom - 1) < 0.01
                ? '1:1 (1B=1PX)'
                : `${camera.zoom.toFixed(2)}x`}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 whitespace-nowrap lg:flex-nowrap">
          {/* Cụm điều khiển Nền địa hình + Thanh trượt độ mờ có hiệu ứng trượt ngang */}
          <div className="flex h-7 items-center rounded-none border border-border-strong bg-surface">
            <button
              type="button"
              onClick={() => setShowTerrain((prev) => !prev)}
              className={`flex h-full cursor-pointer items-center gap-1.5 rounded-none px-2.5 text-[11px] font-bold transition-all duration-200 active:scale-95 ${
                showTerrain
                  ? 'bg-accent-emerald text-white'
                  : 'bg-surface text-ink-secondary hover:bg-canvas hover:text-ink-primary'
              }`}
            >
              <span
                className={`inline-block h-2 w-2 border border-current transition-transform duration-200 ${
                  showTerrain ? 'rotate-45 bg-white' : 'bg-transparent'
                }`}
              />
              <span>{lang === 'vi' ? 'ĐỊA HÌNH' : 'TERRAIN'}</span>
            </button>

            <div
              className={`flex h-full items-center overflow-hidden transition-all duration-250 ease-out ${
                showTerrain
                  ? 'max-w-[190px] border-l border-border-strong px-2.5 opacity-100'
                  : 'pointer-events-none max-w-0 border-l-0 px-0 opacity-0'
              }`}
            >
              <input
                type="range"
                min="30"
                max="85"
                step="5"
                value={Math.round(terrainOpacity * 100)}
                onChange={(e) => setTerrainOpacity(Number(e.target.value) / 100)}
                title={lang === 'vi' ? 'Độ mờ lớp địa hình' : 'Terrain layer opacity'}
                style={{
                  background: `linear-gradient(to right, #10B981 0%, #10B981 ${
                    ((terrainOpacity * 100 - 30) / 55) * 100
                  }%, #27272A ${((terrainOpacity * 100 - 30) / 55) * 100}%, #27272A 100%)`,
                }}
                className="h-2 w-24 cursor-pointer appearance-none rounded-none border border-border-strong outline-none [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-ink-primary [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-none [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-ink-primary [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 [&::-webkit-slider-thumb]:hover:scale-110"
              />
              <span className="ml-2 min-w-[32px] text-right text-[11px] font-bold text-ink-primary tabular-nums">
                {Math.round(terrainOpacity * 100)}%
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => applyButtonZoom(0.75)}
            className="cursor-pointer rounded-none border border-border-strong bg-surface px-1.5 py-0.5 text-[11px] font-bold transition-colors duration-150 hover:bg-canvas"
          >
            [-]
          </button>
          <button
            type="button"
            onClick={() => animateCameraTo({ zoom: 0.25 }, 180)}
            className="cursor-pointer rounded-none border border-border-strong bg-surface px-1.5 py-0.5 text-[11px] font-bold transition-colors duration-150 hover:bg-canvas"
          >
            [0.25x]
          </button>
          <button
            type="button"
            onClick={() => animateCameraTo({ zoom: 1 }, 180)}
            className={`cursor-pointer rounded-none border border-border-strong px-1.5 py-0.5 text-[11px] font-bold transition-colors duration-150 ${
              Math.abs(camera.zoom - 1) < 0.01
                ? 'bg-accent-emerald text-white'
                : 'bg-surface text-ink-primary hover:bg-canvas'
            }`}
          >
            [1:1]
          </button>
          <button
            type="button"
            onClick={() => applyButtonZoom(1.35)}
            className="cursor-pointer rounded-none border border-border-strong bg-surface px-1.5 py-0.5 text-[11px] font-bold transition-colors duration-150 hover:bg-canvas"
          >
            [+]
          </button>
          <button
            type="button"
            onClick={() => animateCameraTo({ x: 0, z: 0 }, 240)}
            className="cursor-pointer rounded-none border border-border-strong bg-ink-primary px-2 py-0.5 text-[11px] font-bold text-white transition-colors duration-150 hover:bg-accent-emerald"
          >
            [0, 0]
          </button>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="cursor-pointer rounded-none border border-border-strong bg-accent-amber px-2 py-0.5 text-[11px] font-bold text-white transition-colors duration-150 hover:bg-ink-primary"
            >
              {isFullscreen
                ? lang === 'vi'
                  ? '[THU NHỎ]'
                  : '[EXIT FULL]'
                : lang === 'vi'
                ? '[TOÀN MÀN HÌNH]'
                : '[FULLSCREEN]'}
            </button>
          )}
        </div>
      </div>

      {/* Khung vẽ bản đồ */}
      <div className="relative select-none overflow-hidden">
        <canvas
          ref={canvasRef}
          style={{ width: `${canvasSize.width}px`, height: `${canvasSize.height}px` }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            dragRef.current.dragging = false;
            setIsDragging(false);
            setHoveredPin(null);
          }}
          className={`block ${canvasCursorClass}`}
        />

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-none border border-border-strong bg-surface/95 px-2.5 py-1 text-[10px] font-bold text-ink-primary tabular-nums">
          <div className="mb-1 h-1.5 w-[100px] border-x-2 border-b-2 border-ink-primary" />
          <span>
            100 PX = {scaleBlocks} {lang === 'vi' ? 'BLOCK' : 'BLOCKS'}
          </span>
        </div>
      </div>
    </div>
  );
}