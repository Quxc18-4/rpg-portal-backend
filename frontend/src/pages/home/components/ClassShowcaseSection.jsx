import { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../../hooks/useLanguage';
import { resolveMediaUrl } from '../../../api/services/content.api';
import TacticalLoader from '../../../components/ui/TacticalLoader';

function extractYoutubeEmbedUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    let videoId = '';
    if (parsed.hostname.includes('youtu.be')) {
      videoId = parsed.pathname.replace('/', '').split('/')[0];
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.replace('/embed/', '').split('/')[0];
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.replace('/shorts/', '').split('/')[0];
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    return videoId ? `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1` : '';
  } catch {
    return '';
  }
}

function isLocalVideoFile(url, clipType) {
  if (clipType === 'LOCAL_VIDEO') return true;
  if (!url) return false;
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

function getMetricAtLevel(metric, level) {
  if (!metric) return 0;
  if (Array.isArray(metric.levelValues) && metric.levelValues[level - 1] !== undefined) {
    return metric.levelValues[level - 1];
  }
  const base = Number(metric.base || 0);
  const perLevel = Number(metric.perLevel || 0);
  return Math.round((base + perLevel * (level - 1)) * 100) / 100;
}

function getPassiveBonusAtLevel(bonus, level) {
  if (!bonus) return 0;
  if (Array.isArray(bonus.levelValues) && bonus.levelValues[level - 1] !== undefined) {
    return Number(bonus.levelValues[level - 1]) || 0;
  }
  const base = Number(bonus.base || 0);
  const perLevel = Number(bonus.perLevel || 0);
  return Math.round((base + perLevel * (level - 1)) * 100) / 100;
}

function renderDifficultyDiamonds(difficulty = 3) {
  const filled = Math.max(1, Math.min(5, Number(difficulty) || 3));
  return '◆'.repeat(filled) + '◇'.repeat(5 - filled);
}

function formatVersionNumber(versionTag) {
  const raw = String(versionTag || '1.0').trim();
  const stripped = raw.replace(/^patch[_\s-]*/i, '').trim();
  return stripped || '1.0';
}

function splitParagraphsByNewline(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseLevelBreakdown(levelDesc) {
  if (!levelDesc || typeof levelDesc !== 'string') return { header: '', items: [] };
  const colonIdx = levelDesc.indexOf(':');
  let header = '';
  let body = levelDesc;

  if (colonIdx > 0 && colonIdx < 32) {
    header = levelDesc.slice(0, colonIdx).trim();
    body = levelDesc.slice(colonIdx + 1).trim();
  }

  const rawItems = body
    .split(/\s*[•|]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  const dedupedItems = rawItems.filter((item) => {
    const clean = item.trim();
    if (/^(cd|hồi chiêu|cooldown)\s*:?\s*\d+(\.\d+)?s$/i.test(clean)) return false;
    if (/^\d+(\.\d+)?\s*(mana|rage|nộ|stamina|thể lực|năng lượng)$/i.test(clean)) return false;
    if (/^\d+(\.\d+)?%\s*(st|sát thương|dmg|damage)$/i.test(clean)) return false;
    return true;
  });

  return { header, items: dedupedItems };
}

export default function ClassShowcaseSection({
  classes = [],
  loading = false,
  isAdmin = false,
  onOpenCreateClass,
  onOpenEditClass,
}) {
  const { lang } = useLanguage();
  const [selectedCode, setSelectedCode] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [previewLevel, setPreviewLevel] = useState(1);

  const [onlyWithClip, setOnlyWithClip] = useState(false);
  const [skillQuery, setSkillQuery] = useState('');
  const [expandVideo, setExpandVideo] = useState(false);

  // 'CLASS_REVIEW' (Sân khấu 1: Hồ sơ hệ phái trọn 1 khung) | 'SKILL_STAGE' (Sân khấu 2: Chi tiết kỹ năng 50/50)
  const [activeStage, setActiveStage] = useState('CLASS_REVIEW');
  const [activePopover, setActivePopover] = useState(null); // null | 'CLASS' | 'SKILL_LIST'

  const sectionRef = useRef(null);
  const focusBarWrapperRef = useRef(null);
  const scrollAnimRef = useRef(null);

  const smoothScrollToSectionTop = useCallback((topMargin = 12, duration = 340) => {
    const targetEl = sectionRef.current;
    if (!targetEl) return;

    if (scrollAnimRef.current) {
      cancelAnimationFrame(scrollAnimRef.current);
    }

    const startY = window.scrollY;
    const rect = targetEl.getBoundingClientRect();
    const targetY = Math.max(0, startY + rect.top - topMargin);
    const diff = targetY - startY;

    if (Math.abs(diff) < 2) return;

    const startTime = performance.now();
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      window.scrollTo(0, startY + diff * easeOutCubic(progress));
      if (progress < 1) {
        scrollAnimRef.current = requestAnimationFrame(step);
      } else {
        scrollAnimRef.current = null;
      }
    };

    scrollAnimRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    return () => {
      if (scrollAnimRef.current) cancelAnimationFrame(scrollAnimRef.current);
    };
  }, []);

  const validClasses = useMemo(
    () => classes.filter((c) => c && typeof c.code === 'string' && c.code.trim().length > 0),
    [classes]
  );

  const activeClass = useMemo(
    () => validClasses.find((c) => c.code === selectedCode) || validClasses[0] || null,
    [validClasses, selectedCode]
  );

  const allSkills = useMemo(() => activeClass?.skills || [], [activeClass]);

  const allActiveSkills = useMemo(
    () => allSkills.filter((sk) => !sk.isPassive),
    [allSkills]
  );

  const allPassiveSkills = useMemo(
    () => allSkills.filter((sk) => Boolean(sk.isPassive)),
    [allSkills]
  );

  const orderedAllSkills = useMemo(
    () => [...allActiveSkills, ...allPassiveSkills],
    [allActiveSkills, allPassiveSkills]
  );

  const getSkillKey = useCallback((sk, fallbackIdx = 0) => {
    return sk?.skillId || `${sk?.name || 'skill'}-${fallbackIdx}`;
  }, []);

  // Thống kê clip của Class hiện tại để gắn lên thanh điều hướng Sân khấu 1
  const clipSummary = useMemo(() => {
    let count = 0;
    let firstClipKey = '';
    orderedAllSkills.forEach((sk, idx) => {
      const hasClip = Boolean(sk.clipUrl && sk.clipType && sk.clipType !== 'NONE');
      if (hasClip) {
        count += 1;
        if (!firstClipKey) {
          firstClipKey = getSkillKey(sk, idx);
        }
      }
    });
    return { count, firstClipKey };
  }, [orderedAllSkills, getSkillKey]);

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return allSkills.filter((sk) => {
      if (onlyWithClip && (!sk.clipUrl || sk.clipType === 'NONE')) return false;
      if (!q) return true;
      const inName = String(sk.name || '').toLowerCase().includes(q);
      const inDesc = String(sk.description || '').toLowerCase().includes(q);
      return inName || inDesc;
    });
  }, [allSkills, onlyWithClip, skillQuery]);

  const activeSkillsList = useMemo(
    () => filteredSkills.filter((sk) => !sk.isPassive),
    [filteredSkills]
  );

  const passiveSkillsList = useMemo(
    () => filteredSkills.filter((sk) => Boolean(sk.isPassive)),
    [filteredSkills]
  );

  const activeSkill = useMemo(() => {
    if (orderedAllSkills.length === 0) return null;
    if (selectedSkillId) {
      const matched = orderedAllSkills.find(
        (sk, idx) => getSkillKey(sk, idx) === selectedSkillId
      );
      if (matched) return matched;
    }
    return orderedAllSkills[0];
  }, [orderedAllSkills, selectedSkillId, getSkillKey]);

  const currentSkillIndex = useMemo(() => {
    if (!activeSkill) return 0;
    const foundIdx = orderedAllSkills.indexOf(activeSkill);
    return foundIdx >= 0 ? foundIdx : 0;
  }, [orderedAllSkills, activeSkill]);

  const prevSkillObj = useMemo(() => {
    if (orderedAllSkills.length <= 1) return null;
    const prevIdx = (currentSkillIndex - 1 + orderedAllSkills.length) % orderedAllSkills.length;
    return { skill: orderedAllSkills[prevIdx], index: prevIdx };
  }, [orderedAllSkills, currentSkillIndex]);

  const nextSkillObj = useMemo(() => {
    if (orderedAllSkills.length <= 1) return null;
    const nextIdx = (currentSkillIndex + 1) % orderedAllSkills.length;
    return { skill: orderedAllSkills[nextIdx], index: nextIdx };
  }, [orderedAllSkills, currentSkillIndex]);

  const handleSelectClass = useCallback(
    (code, shouldScrollToStage = true) => {
      setSelectedCode(code);
      setSelectedSkillId('');
      setPreviewLevel(1);
      setSkillQuery('');
      setOnlyWithClip(false);
      setActivePopover(null);

      if (shouldScrollToStage) {
        smoothScrollToSectionTop(12, 340);
      }
    },
    [smoothScrollToSectionTop]
  );

  // Chuyển từ Hồ Sơ Class sang Sân Khấu Kỹ Năng (hoặc chọn kỹ năng mới trong Sân Khấu 2)
  const handleOpenSkillStage = useCallback(
    (targetSkillKey = '') => {
      const wasInSkillStage = activeStage === 'SKILL_STAGE';
      if (targetSkillKey) {
        setSelectedSkillId(targetSkillKey);
      } else if (!selectedSkillId && orderedAllSkills[0]) {
        setSelectedSkillId(getSkillKey(orderedAllSkills[0], 0));
      }
      setPreviewLevel(1);
      setActivePopover(null);
      setActiveStage('SKILL_STAGE');

      if (!wasInSkillStage) {
        smoothScrollToSectionTop(12, 340);
      }
    },
    [activeStage, selectedSkillId, orderedAllSkills, getSkillKey, smoothScrollToSectionTop]
  );

  const handleStepSkill = useCallback(
    (delta) => {
      if (orderedAllSkills.length === 0) return;
      const total = orderedAllSkills.length;
      const nextIdx = (currentSkillIndex + delta + total) % total;
      const nextSkill = orderedAllSkills[nextIdx];
      handleOpenSkillStage(getSkillKey(nextSkill, nextIdx));
    },
    [orderedAllSkills, currentSkillIndex, handleOpenSkillStage, getSkillKey]
  );

  const handleBackToClassReview = useCallback(() => {
    setActiveStage('CLASS_REVIEW');
    setActivePopover(null);
    smoothScrollToSectionTop(12, 340);
  }, [smoothScrollToSectionTop]);

  // Đóng popover khi click ra ngoài & hỗ trợ phím tắt Left / Right / Esc khi ở Sân khấu Kỹ năng
  useEffect(() => {
    if (activeStage !== 'SKILL_STAGE') return undefined;

    const handleClickOutside = (e) => {
      if (
        activePopover &&
        focusBarWrapperRef.current &&
        !focusBarWrapperRef.current.contains(e.target)
      ) {
        setActivePopover(null);
      }
    };

    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'Escape') {
        if (activePopover) {
          setActivePopover(null);
        } else {
          handleBackToClassReview();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepSkill(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepSkill(1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeStage, activePopover, handleStepSkill, handleBackToClassReview]);

  const maxSkillLevel = Math.max(1, activeSkill?.maxLevel || 1);
  const safePreviewLevel =
    previewLevel >= 1 && previewLevel <= maxSkillLevel ? previewLevel : 1;

  const accentColor = activeClass?.accentColor || '#B45309';
  const bannerUrl = resolveMediaUrl(activeClass?.bannerUrl);
  const artworkUrl = resolveMediaUrl(activeClass?.artworkUrl);
  const loreParagraphs = useMemo(
    () => splitParagraphsByNewline(activeClass?.lore),
    [activeClass?.lore]
  );

  const combatBars = [
    {
      key: 'attack',
      label: lang === 'vi' ? 'TẤN CÔNG' : 'ATTACK',
      value: activeClass?.stats?.attack ?? 70,
    },
    {
      key: 'defense',
      label: lang === 'vi' ? 'PHÒNG THỦ' : 'DEFENSE',
      value: activeClass?.stats?.defense ?? 70,
    },
    {
      key: 'mobility',
      label: lang === 'vi' ? 'CƠ ĐỘNG' : 'MOBILITY',
      value: activeClass?.stats?.mobility ?? 70,
    },
    {
      key: 'control',
      label: lang === 'vi' ? 'KHỐNG CHẾ' : 'CONTROL',
      value: activeClass?.stats?.control ?? 70,
    },
  ];

  const renderSkillCard = (sk, idx) => {
    const keyId = getSkillKey(sk, idx);
    const isSelected = activeSkill === sk;
    const hasClip = Boolean(sk.clipUrl && sk.clipType !== 'NONE');
    const reqLv = Math.max(1, Number(sk.requiredPlayerLevel || 1));

    return (
      <button
        key={keyId}
        type="button"
        onClick={() => handleOpenSkillStage(keyId)}
        style={
          isSelected
            ? {
                borderColor: accentColor,
                backgroundColor: '#26211C',
              }
            : undefined
        }
        className={`flex flex-col justify-between border-2 px-2.5 py-2 text-left transition-all duration-200 ${
          isSelected
            ? 'translate-x-0.5 text-white'
            : 'border-t-[#373737] border-l-[#373737] border-b-[#57534E] border-r-[#57534E] bg-[#1D1916] text-stone-300 hover:border-amber-700/70 hover:bg-[#25201C]'
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-1.5 font-mono text-[10px]">
          <span
            className={`tabular-nums ${
              reqLv > 1 ? 'text-amber-400/90' : 'text-stone-400'
            }`}
          >
            {lang === 'vi' ? `MỞ KHÓA LV.${reqLv}` : `UNLOCK LV.${reqLv}`}
          </span>
          {hasClip && (
            <span className="bg-amber-600 px-1 font-bold text-[#141210]">
              [CLIP]
            </span>
          )}
        </div>

        <div className="line-clamp-1 text-xs font-extrabold text-amber-50 sm:text-[13px]">
          {sk.name}
        </div>
      </button>
    );
  };

  const renderSkillMedia = () => {
    const rawUrl = activeSkill?.clipUrl || '';
    const clipType = activeSkill?.clipType || 'NONE';

    if (isLocalVideoFile(rawUrl, clipType)) {
      const videoSrc = resolveMediaUrl(rawUrl);
      return (
        <div className="aspect-video w-full overflow-hidden border-2 border-amber-600/80 bg-black">
          <video
            key={videoSrc}
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
            controls
            className="h-full w-full object-cover"
          />
        </div>
      );
    }

    const embedUrl = extractYoutubeEmbedUrl(rawUrl);
    if (embedUrl) {
      return (
        <div className="aspect-video w-full overflow-hidden border-2 border-amber-600/80 bg-black">
          <iframe
            key={embedUrl}
            src={embedUrl}
            title={activeSkill?.name || 'Skill Preview'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      );
    }

    return (
      <div className="flex aspect-video w-full items-center justify-center border border-amber-500 bg-[#12100E] p-4 font-mono text-xs text-amber-400">
        {lang === 'vi' ? '[LIÊN KẾT MEDIA KHÔNG HỢP LỆ]' : '[INVALID MEDIA URL]'}
      </div>
    );
  };

  const hasActiveClip = Boolean(
    activeSkill?.clipUrl && activeSkill?.clipType && activeSkill.clipType !== 'NONE'
  );

  const damageVal = getMetricAtLevel(activeSkill?.weaponDamagePct, safePreviewLevel);
  const cooldownVal = getMetricAtLevel(activeSkill?.cooldown, safePreviewLevel);
  const costVal = getMetricAtLevel(activeSkill?.resourceCost, safePreviewLevel);

  const visibleStatBoxes = [
    damageVal > 0 && {
      key: 'dmg',
      label: lang === 'vi' ? 'SÁT THƯƠNG VŨ KHÍ' : 'WEAPON DMG',
      value: `${damageVal}%`,
      colorClass: 'text-rose-400',
    },
    cooldownVal > 0 && {
      key: 'cd',
      label: lang === 'vi' ? 'HỒI CHIÊU' : 'COOLDOWN',
      value: `${cooldownVal}s`,
      colorClass: 'text-amber-400',
    },
    costVal > 0 && {
      key: 'cost',
      label:
        lang === 'vi'
          ? `TIÊU HAO (${activeClass?.resourceType || 'TÀI NGUYÊN'})`
          : `COST (${activeClass?.resourceType || 'RESOURCE'})`,
      value: `${costVal}`,
      colorClass: 'text-sky-400',
    },
  ].filter(Boolean);

  const currentLevelDesc =
    Array.isArray(activeSkill?.levelDescriptions) &&
    activeSkill.levelDescriptions[safePreviewLevel - 1]
      ? activeSkill.levelDescriptions[safePreviewLevel - 1]
      : '';

  const levelBreakdown = parseLevelBreakdown(currentLevelDesc);

  const hasPassiveBonuses =
    Array.isArray(activeSkill?.passiveBonuses) && activeSkill.passiveBonuses.length > 0;

  const shouldShowPassiveBonuses =
    hasPassiveBonuses && (!currentLevelDesc || maxSkillLevel > 1);

  const isDiffMode = Boolean(currentLevelDesc && maxSkillLevel > 1);

  const skillDescParagraphs = splitParagraphsByNewline(activeSkill?.description);
  const unlockPlayerLevel = Math.max(1, Number(activeSkill?.requiredPlayerLevel || 1));

  const clipSourceLabel =
    activeSkill?.clipType === 'LOCAL_VIDEO'
      ? lang === 'vi'
        ? 'Video thực chiến In-Game'
        : 'In-Game Combat Footage'
      : lang === 'vi'
      ? 'Video minh họa YouTube'
      : 'YouTube Showcase';

  const activeSkillKey = activeSkill ? getSkillKey(activeSkill, currentSkillIndex) : '';

  return (
    <section
      ref={sectionRef}
      className="relative border-2 border-border-strong bg-[#161412] text-stone-100"
    >
      {loading ? (
        <div className="p-6">
          <TacticalLoader
            label={
              lang === 'vi' ? 'ĐANG MỞ SỔ BỘ HỘI QUÁN...' : 'OPENING GUILD REGISTRY...'
            }
          />
        </div>
      ) : !activeClass ? (
        <div className="p-8 font-mono text-xs uppercase text-stone-400">
          {lang === 'vi' ? '[CHƯA CÓ DỮ LIỆU HỆ PHÁI]' : '[NO CLASS DATA AVAILABLE]'}
        </div>
      ) : activeStage === 'CLASS_REVIEW' ? (
        /* ==================== SÂN KHẤU 1: HỒ SƠ HỆ PHÁI TRỌN 1 KHUNG MÀN HÌNH ==================== */
        <div className="animate-fade-slide-up flex min-h-[calc(100vh-24px)] flex-col justify-between bg-[#161412]">
          <div>
            {/* 1. HEADER HỘI QUÁN MẠO HIỂM GIẢ + CHUYỂN TAB NHANH */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#3A322A] bg-[#1F1B17] px-5 py-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  <span>
                    {lang === 'vi'
                      ? '[ĐẠI SẢNH MẠO HIỂM GIẢ // SỔ BỘ HỆ PHÁI]'
                      : "[ADVENTURER'S GUILD HALL // CLASS REGISTRY]"}
                  </span>
                  <span className="text-stone-500">|</span>
                  <span className="text-stone-300 tabular-nums">
                    {validClasses.length}{' '}
                    {lang === 'vi' ? 'HỆ PHÁI HIỆN HÀNH' : 'ACTIVE ORDERS'}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-extrabold uppercase tracking-tight text-amber-50 sm:text-2xl">
                  {lang === 'vi'
                    ? 'ĐẠI SẢNH HỆ PHÁI & HỒ SƠ CHIẾN ĐẤU'
                    : 'GUILD CLASS HALL & COMBAT DOSSIER'}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Bộ chuyển Tab 2 tầng */}
                <div className="flex items-center border border-[#3A322A] bg-[#141210] p-0.5 font-mono text-[11px] font-bold">
                  <span
                    style={{ backgroundColor: accentColor }}
                    className="px-2.5 py-1 uppercase text-white"
                  >
                    {lang === 'vi' ? '01. HỒ SƠ CLASS' : '01. CLASS REVIEW'}
                  </span>
                  <button
                    type="button"
                    disabled={orderedAllSkills.length === 0}
                    onClick={() => handleOpenSkillStage()}
                    className="px-2.5 py-1 uppercase text-stone-300 transition-colors hover:bg-[#1F1B17] hover:text-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {lang === 'vi'
                      ? `02. BỘ KỸ NĂNG (${orderedAllSkills.length})`
                      : `02. SKILL CODEX (${orderedAllSkills.length})`}
                  </button>
                </div>

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenEditClass?.(activeClass)}
                      className="border border-amber-500 bg-[#161412] px-3 py-1.5 font-mono text-xs font-bold uppercase text-amber-400 transition-colors duration-150 hover:bg-amber-500 hover:text-[#161412]"
                    >
                      {lang === 'vi'
                        ? `[CHỈNH SỬA ${activeClass.code}]`
                        : `[EDIT ${activeClass.code}]`}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCreateClass?.()}
                      className="border border-accent-emerald bg-accent-emerald px-3 py-1.5 font-mono text-xs font-bold uppercase text-white transition-colors duration-150 hover:opacity-90"
                    >
                      {lang === 'vi' ? '[+ THÊM CLASS]' : '[+ NEW CLASS]'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 2. BỨC TƯỜNG HUY HIỆU 7 HỆ PHÁI */}
            <div className="border-b-2 border-[#3A322A] bg-[#12100E] p-4">
              <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                <span>
                  {lang === 'vi'
                    ? '▸ CHỌN HUY HIỆU NGHỀ NGHIỆP ĐỂ XEM HỒ SƠ CHIẾN ĐẤU'
                    : '▸ SELECT A GUILD CLASS CREST TO INSPECT DOSSIER'}
                </span>
                <span className="text-amber-400">[{activeClass.code}]</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {validClasses.map((cls) => {
                  const isSelected = cls.code === activeClass.code;
                  const clsAccent = cls.accentColor || '#B45309';
                  const thumbSrc = resolveMediaUrl(cls.artworkUrl);

                  return (
                    <button
                      key={cls.code}
                      type="button"
                      onClick={() => handleSelectClass(cls.code, true)}
                      style={
                        isSelected
                          ? {
                              borderColor: clsAccent,
                              backgroundColor: '#241F1A',
                            }
                          : undefined
                      }
                      className={`group relative flex flex-col justify-between border-2 p-2.5 text-left transition-all duration-200 ${
                        isSelected
                          ? '-translate-y-0.5 text-white'
                          : 'border-[#332C25] bg-[#1A1714] text-stone-300 hover:-translate-y-0.5 hover:border-amber-700/80 hover:bg-[#211D19]'
                      }`}
                    >
                      <div
                        style={{ backgroundColor: isSelected ? clsAccent : '#3A322A' }}
                        className="mb-2 h-1 w-full transition-colors duration-200"
                      />

                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border-2 border-t-[#373737] border-l-[#373737] border-b-[#A8A29E] border-r-[#A8A29E] bg-[#292524]">
                          {thumbSrc ? (
                            <img
                              src={thumbSrc}
                              alt={cls.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <span
                              style={{ color: clsAccent }}
                              className="font-mono text-xs font-extrabold"
                            >
                              {cls.code.slice(0, 3)}
                            </span>
                          )}
                        </div>

                        <span
                          style={{ color: isSelected ? clsAccent : '#A8A29E' }}
                          className="border border-[#332C25] bg-[#141210] px-1.5 py-0.5 font-mono text-[10px] font-bold"
                        >
                          {cls.resourceType || 'STAMINA'}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                          [{cls.code}]
                        </div>
                        <div className="truncate text-xs font-extrabold uppercase text-amber-50">
                          {cls.name}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-[#2E2720] pt-1.5 font-mono text-[10px]">
                        <span className="text-amber-400">
                          {renderDifficultyDiamonds(cls.difficulty)}
                        </span>
                        <span className="text-stone-400 tabular-nums">
                          {cls.skills?.length || 0} {lang === 'vi' ? 'CHIÊU' : 'SK'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. HỒ SƠ MẠO HIỂM GIẢ CỦA CLASS ĐANG CHỌN (CĂN GIỮA TRONG KHUNG NHÌN) */}
          <div className="relative my-auto flex flex-1 items-center overflow-hidden bg-[#1B1815]">
            {bannerUrl && (
              <img
                key={bannerUrl}
                src={bannerUrl}
                alt={`${activeClass.name} Banner`}
                className="animate-slow-pan-zoom pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-[#161412]/80" />

            <div className="relative z-10 grid w-full grid-cols-1 gap-5 p-5 lg:grid-cols-12">
              {/* Cột Trái (3 cột): Huy hiệu / Artwork Class */}
              <div className="lg:col-span-3">
                <div
                  style={{ borderColor: accentColor }}
                  className="relative flex aspect-square w-full items-center justify-center overflow-hidden border-2 bg-[#12100E] p-1.5 transition-colors duration-300"
                >
                  <div className="flex h-full w-full items-center justify-center overflow-hidden border border-amber-700/40 bg-[#1A1714]">
                    {artworkUrl ? (
                      <img
                        key={artworkUrl}
                        src={artworkUrl}
                        alt={activeClass.name}
                        className="animate-fade-slide-up h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    ) : (
                      <div className="p-4 text-center font-mono">
                        <div
                          style={{ color: accentColor }}
                          className="text-2xl font-extrabold tracking-widest transition-colors duration-300"
                        >
                          [{activeClass.code}]
                        </div>
                        <div className="mt-1 text-[10px] uppercase text-stone-500">
                          {lang === 'vi' ? '[HUY HIỆU HỆ PHÁI]' : '[GUILD EMBLEM]'}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Cột Phải (9 cột): Hàng trên (Trái: Tên + Mô tả | Phải: 4 Stats) -> Hàng dưới (3 Ô Chỉ Số) */}
              <div className="flex flex-col justify-between gap-3.5 lg:col-span-9">
                {/* HÀNG TRÊN: CỘT TRÁI (TÊN + MÔ TẢ LIỀN MẠCH) & CỘT PHẢI (4 STATS) */}
                <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-12 xl:items-stretch">
                  {/* Cột con trái (7 cột): Badge + Tên Class + Mô tả ngay sát bên dưới */}
                  <div className="flex flex-col justify-between gap-3 xl:col-span-7">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span
                          style={{ backgroundColor: accentColor, borderColor: accentColor }}
                          className="shrink-0 border px-2.5 py-0.5 font-bold uppercase text-white transition-colors duration-300"
                        >
                          [{activeClass.code}]
                        </span>
                        <span className="border border-amber-700/70 bg-[#231E19] px-2.5 py-0.5 text-amber-200">
                          {activeClass.roleTag}
                        </span>
                        <span className="shrink-0 border border-stone-700 bg-[#141210] px-2 py-0.5 text-stone-400 tabular-nums">
                          [{formatVersionNumber(activeClass.versionTag)}]
                        </span>
                      </div>

                      <h3 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-amber-50 sm:text-4xl">
                        {activeClass.name}
                      </h3>
                    </div>

                    {/* Mô tả / Tiểu sử Class lấp khít ngay dưới Tên Class */}
                    <div
                      style={{ borderLeftColor: accentColor }}
                      className="flex w-full flex-1 flex-col justify-center space-y-2 border border-[#332C25] border-l-4 bg-[#12100E]/90 px-4 py-3 text-xs leading-relaxed text-stone-200 whitespace-pre-line transition-colors duration-300 sm:text-sm"
                    >
                      {loreParagraphs.map((para, pIdx) => (
                        <p key={pIdx}>{para}</p>
                      ))}
                    </div>
                  </div>

                  {/* Cột con phải (5 cột): Khối 4 Stats Đánh Giá Chiến Đấu */}
                  <div className="flex flex-col justify-center space-y-2 border-2 border-[#3A322A] bg-[#141210] p-3.5 xl:col-span-5">
                    <div className="flex items-center justify-between border-b border-[#2E2720] pb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      <span>
                        {lang === 'vi' ? '[ĐÁNH GIÁ CHIẾN ĐẤU]' : '[COMBAT EVALUATION]'}
                      </span>
                      <span className="text-stone-500">
                        {lang === 'vi' ? 'XẾP HẠNG HỘI QUÁN' : 'GUILD RATING'}
                      </span>
                    </div>
                    {combatBars.map((bar) => (
                      <div key={bar.key} className="space-y-1">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-stone-300">{bar.label}</span>
                          <span className="font-bold text-amber-100 tabular-nums">
                            {bar.value}%
                          </span>
                        </div>
                        <div className="h-2 w-full border border-[#3A322A] bg-[#1F1B17]">
                          <div
                            style={{
                              width: `${Math.min(100, Math.max(0, bar.value))}%`,
                              backgroundColor: accentColor,
                            }}
                            className="h-full transition-[width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* HÀNG DƯỚI: 3 Ô CHỈ SỐ (MÁU TỐI ĐA - RESOURCE - ĐỘ KHÓ) */}
                <div className="grid grid-cols-3 gap-2.5 font-mono text-xs">
                  <div className="border-2 border-t-[#373737] border-l-[#373737] border-b-[#78716C] border-r-[#78716C] bg-[#24201C] p-2.5">
                    <div className="text-[10px] uppercase text-stone-400">
                      {lang === 'vi' ? 'MÁU TỐI ĐA' : 'MAX HEALTH'}
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-emerald-400 tabular-nums sm:text-base">
                      {activeClass.maxHealth ?? 1000} HP
                    </div>
                  </div>
                  <div className="border-2 border-t-[#373737] border-l-[#373737] border-b-[#78716C] border-r-[#78716C] bg-[#24201C] p-2.5">
                    <div className="text-[10px] uppercase text-stone-400">
                      {activeClass.resourceType ||
                        (lang === 'vi' ? 'TÀI NGUYÊN' : 'RESOURCE')}
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-sky-400 tabular-nums sm:text-base">
                      {activeClass.maxResource ?? 100}
                    </div>
                  </div>
                  <div className="border-2 border-t-[#373737] border-l-[#373737] border-b-[#78716C] border-r-[#78716C] bg-[#24201C] p-2.5">
                    <div className="text-[10px] uppercase text-stone-400">
                      {lang === 'vi' ? 'ĐỘ KHÓ' : 'DIFFICULTY'}
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-amber-400 tabular-nums sm:text-base">
                      {renderDifficultyDiamonds(activeClass.difficulty)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4. THANH HÀNH ĐỘNG CHUYỂN SANG TAB CHI TIẾT KỸ NĂNG (THAY THẾ LƯỚI 11 Ô) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#3A322A] bg-[#141210] px-5 py-3.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                style={{ backgroundColor: accentColor }}
                className="inline-block h-2.5 w-2.5 shrink-0"
              />
              <span className="font-bold uppercase text-amber-100">
                {lang === 'vi'
                  ? `BỘ KỸ NĂNG ${activeClass.name}:`
                  : `${activeClass.name} SKILLSET:`}
              </span>
              <span className="border border-[#3A322A] bg-[#1C1815] px-2 py-0.5 text-[11px] font-bold text-emerald-400 tabular-nums">
                {allActiveSkills.length} {lang === 'vi' ? 'CHỦ ĐỘNG' : 'ACTIVE'}
              </span>
              <span className="border border-[#3A322A] bg-[#1C1815] px-2 py-0.5 text-[11px] font-bold text-amber-300 tabular-nums">
                {allPassiveSkills.length} {lang === 'vi' ? 'BỊ ĐỘNG' : 'PASSIVE'}
              </span>
              {clipSummary.count > 0 && (
                <span className="border border-amber-600/60 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-400 tabular-nums">
                  {clipSummary.count} {lang === 'vi' ? 'CLIP THỰC CHIẾN' : 'COMBAT CLIPS'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {clipSummary.count > 0 && clipSummary.firstClipKey && (
                <button
                  type="button"
                  onClick={() => handleOpenSkillStage(clipSummary.firstClipKey)}
                  className="border border-amber-500/80 bg-[#1C1815] px-3.5 py-2 text-xs font-bold uppercase text-amber-300 transition-colors hover:bg-amber-500 hover:text-[#141210]"
                >
                  {lang === 'vi'
                    ? `[▶ XEM CLIP THỰC CHIẾN (${clipSummary.count})]`
                    : `[▶ WATCH CLIPS (${clipSummary.count})]`}
                </button>
              )}

              {orderedAllSkills.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleOpenSkillStage()}
                  style={{
                    backgroundColor: accentColor,
                    borderColor: accentColor,
                  }}
                  className="border-2 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-white transition-opacity hover:opacity-90"
                >
                  {lang === 'vi'
                    ? `[XEM CHI TIẾT BỘ KỸ NĂNG (${orderedAllSkills.length}) ▸]`
                    : `[INSPECT FULL SKILLSET (${orderedAllSkills.length}) ▸]`}
                </button>
              ) : (
                <span className="border border-[#3A322A] bg-[#1C1815] px-3 py-2 text-stone-500">
                  {lang === 'vi' ? '[CHƯA CÓ DỮ LIỆU KỸ NĂNG]' : '[NO SKILLS REGISTERED]'}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ==================== SÂN KHẤU 2: CHI TIẾT KỸ NĂNG & CLIP (CHIA 50% - 50%) ==================== */
        <div className="flex min-h-[calc(100vh-24px)] flex-col justify-between bg-[#1B1815]">
          {/* THANH ĐIỀU HƯỚNG 44PX TRÊN ĐỈNH */}
          <div ref={focusBarWrapperRef} className="animate-fade-slide-up relative z-20">
            <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-b-2 border-[#3A322A] bg-[#141210] px-3 py-1.5 font-mono text-xs">
              {/* LỚP 1: ĐỔI NHANH CLASS TẠI CHỖ */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActivePopover((prev) => (prev === 'CLASS' ? null : 'CLASS'))
                  }
                  style={{
                    borderColor: activePopover === 'CLASS' ? accentColor : undefined,
                    color: activePopover === 'CLASS' ? '#FFFFFF' : accentColor,
                    backgroundColor: activePopover === 'CLASS' ? accentColor : '#1C1815',
                  }}
                  className="border border-[#3A322A] px-2.5 py-1 text-[11px] font-extrabold uppercase transition-colors hover:border-amber-500"
                  title={lang === 'vi' ? 'Đổi nhanh hệ phái' : 'Switch Class'}
                >
                  [{activeClass.code} {activePopover === 'CLASS' ? '▴' : '▾'}]
                </button>

                <span className="hidden text-stone-600 sm:inline">|</span>

                <span className="hidden text-[11px] font-bold text-stone-400 tabular-nums md:inline">
                  {String(currentSkillIndex + 1).padStart(2, '0')}/
                  {String(orderedAllSkills.length).padStart(2, '0')}
                </span>
              </div>

              {/* LỚP 2: DẢI Ô SỐ NHẢY VỌT TRỰC TIẾP */}
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepSkill(-1)}
                  className="border border-[#3A322A] bg-[#1C1815] px-2 py-1 text-[11px] font-bold text-stone-300 transition-colors hover:border-amber-500 hover:text-amber-400"
                  title={lang === 'vi' ? 'Chiêu trước (←)' : 'Previous Skill (←)'}
                >
                  [&lt;]
                </button>

                {allActiveSkills.map((sk, idx) => {
                  const keyId = getSkillKey(sk, idx);
                  const isSel = activeSkill === sk;
                  const hasClip = Boolean(sk.clipUrl && sk.clipType !== 'NONE');
                  const codeLabel = String(idx + 1).padStart(2, '0');

                  return (
                    <div key={keyId} className="group relative">
                      <button
                        type="button"
                        onClick={() => handleOpenSkillStage(keyId)}
                        style={
                          isSel
                            ? {
                                borderColor: accentColor,
                                backgroundColor: accentColor,
                                color: '#FFFFFF',
                              }
                            : undefined
                        }
                        className={`relative border px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                          isSel
                            ? ''
                            : 'border-[#3A322A] bg-[#1C1815] text-stone-300 hover:border-amber-500 hover:text-white'
                        }`}
                      >
                        {codeLabel}
                        {hasClip && (
                          <span
                            className={`absolute top-0.5 right-0.5 h-1.5 w-1.5 ${
                              isSel ? 'bg-white' : 'bg-amber-500'
                            }`}
                          />
                        )}
                      </button>

                      <div className="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap border border-amber-500/80 bg-[#12100E] px-2 py-1 text-[10px] font-bold text-amber-100 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
                        <span className="text-amber-400">[{codeLabel}]</span> {sk.name}
                        {hasClip && (
                          <span className="ml-1.5 bg-amber-600 px-1 text-[9px] text-[#141210]">
                            CLIP
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {allActiveSkills.length > 0 && allPassiveSkills.length > 0 && (
                  <span className="mx-0.5 text-stone-600">|</span>
                )}

                {allPassiveSkills.map((sk, pIdx) => {
                  const globalIdx = allActiveSkills.length + pIdx;
                  const keyId = getSkillKey(sk, globalIdx);
                  const isSel = activeSkill === sk;
                  const hasClip = Boolean(sk.clipUrl && sk.clipType !== 'NONE');
                  const codeLabel = `P${pIdx + 1}`;

                  return (
                    <div key={keyId} className="group relative">
                      <button
                        type="button"
                        onClick={() => handleOpenSkillStage(keyId)}
                        style={
                          isSel
                            ? {
                                borderColor: accentColor,
                                backgroundColor: accentColor,
                                color: '#FFFFFF',
                              }
                            : undefined
                        }
                        className={`relative border px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                          isSel
                            ? ''
                            : 'border-[#3A322A] bg-[#1A1714] text-amber-300/80 hover:border-amber-500 hover:text-amber-200'
                        }`}
                      >
                        {codeLabel}
                        {hasClip && (
                          <span
                            className={`absolute top-0.5 right-0.5 h-1.5 w-1.5 ${
                              isSel ? 'bg-white' : 'bg-amber-500'
                            }`}
                          />
                        )}
                      </button>

                      <div className="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap border border-amber-500/80 bg-[#12100E] px-2 py-1 text-[10px] font-bold text-amber-100 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
                        <span className="text-amber-400">[{codeLabel}]</span> {sk.name}
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handleStepSkill(1)}
                  className="border border-[#3A322A] bg-[#1C1815] px-2 py-1 text-[11px] font-bold text-stone-300 transition-colors hover:border-amber-500 hover:text-amber-400"
                  title={lang === 'vi' ? 'Chiêu tiếp theo (→)' : 'Next Skill (→)'}
                >
                  [&gt;]
                </button>
              </div>

              {/* LỚP 3: MỞ BẢNG XỔ DANH SÁCH TỰ ĐÓNG & QUAY LẠI HỒ SƠ CLASS */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setActivePopover((prev) =>
                      prev === 'SKILL_LIST' ? null : 'SKILL_LIST'
                    )
                  }
                  className={`border px-2.5 py-1 text-[11px] font-bold uppercase transition-colors ${
                    activePopover === 'SKILL_LIST'
                      ? 'border-amber-500 bg-amber-500 text-[#141210]'
                      : 'border-[#3A322A] bg-[#1C1815] text-amber-300 hover:border-amber-500'
                  }`}
                >
                  {lang === 'vi'
                    ? `[☰ DANH SÁCH ${activePopover === 'SKILL_LIST' ? '▴' : '▾'}]`
                    : `[☰ ALL SKILLS ${activePopover === 'SKILL_LIST' ? '▴' : '▾'}]`}
                </button>

                <button
                  type="button"
                  onClick={handleBackToClassReview}
                  className="border border-stone-600 bg-[#1C1815] px-2.5 py-1 text-[11px] font-bold uppercase text-stone-200 transition-colors hover:border-amber-500 hover:bg-amber-500 hover:text-[#141210]"
                  title={
                    lang === 'vi'
                      ? 'Quay lại Hồ sơ Hệ phái (Esc)'
                      : 'Back to Class Dossier (Esc)'
                  }
                >
                  {lang === 'vi' ? '[◂ HỒ SƠ CLASS]' : '[◂ CLASS DOSSIER]'}
                </button>
              </div>
            </div>

            {/* POPOVER NEO CỤC BỘ A: CHUYỂN NHANH HỆ PHÁI */}
            {activePopover === 'CLASS' && (
              <div className="animate-fade-slide-up absolute top-full right-0 left-0 z-30 border-x-2 border-b-2 border-amber-500/80 bg-[#141210] p-3.5 font-mono text-xs">
                <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase text-stone-400">
                  <span>
                    {lang === 'vi'
                      ? '▸ CHỌN NHANH HỆ PHÁI KHÁC:'
                      : '▸ QUICK SWITCH CLASS ORDER:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    className="text-stone-400 hover:text-white"
                  >
                    [✕]
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  {validClasses.map((cls) => {
                    const isSel = cls.code === activeClass.code;
                    const cAccent = cls.accentColor || '#B45309';
                    return (
                      <button
                        key={cls.code}
                        type="button"
                        onClick={() => handleSelectClass(cls.code, false)}
                        style={
                          isSel
                            ? {
                                borderColor: cAccent,
                                backgroundColor: '#241F1A',
                              }
                            : undefined
                        }
                        className={`border-2 px-2.5 py-2 text-left transition-colors ${
                          isSel
                            ? 'text-white'
                            : 'border-[#332C25] bg-[#1A1714] text-stone-300 hover:border-amber-600'
                        }`}
                      >
                        <div
                          style={{ color: cAccent }}
                          className="text-[10px] font-extrabold"
                        >
                          [{cls.code}]
                        </div>
                        <div className="truncate text-xs font-bold uppercase text-amber-50">
                          {cls.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* POPOVER NEO CỤC BỘ B: BẢNG XỔ DANH SÁCH KỸ NĂNG TỰ ĐÓNG */}
            {activePopover === 'SKILL_LIST' && (
              <div className="animate-fade-slide-up absolute top-full right-0 left-0 z-30 border-x-2 border-b-2 border-amber-500/80 bg-[#141210] p-4 font-mono text-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#2E2720] pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold uppercase text-amber-400">
                      {lang === 'vi'
                        ? `[CHỌN NHANH KỸ NĂNG // ${activeClass.name}]`
                        : `[QUICK JUMP SKILL // ${activeClass.name}]`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOnlyWithClip((prev) => !prev)}
                      className={`border px-2 py-0.5 text-[10px] font-bold uppercase transition-colors ${
                        onlyWithClip
                          ? 'border-amber-500 bg-amber-600 text-[#141210]'
                          : 'border-[#3A322A] bg-[#1C1815] text-stone-400 hover:text-white'
                      }`}
                    >
                      {lang === 'vi' ? '[CHỈ HIỆN CÓ CLIP]' : '[WITH CLIP ONLY]'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={skillQuery}
                      onChange={(e) => setSkillQuery(e.target.value)}
                      placeholder={
                        lang === 'vi' ? 'Lọc tên kỹ năng...' : 'Filter skill name...'
                      }
                      className="w-52 border border-[#443B32] bg-[#1C1815] px-2.5 py-1 text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="border border-[#3A322A] bg-[#1C1815] px-2 py-1 text-[11px] font-bold text-stone-400 hover:text-white"
                    >
                      [✕]
                    </button>
                  </div>
                </div>

                {filteredSkills.length === 0 ? (
                  <div className="border border-[#2E2720] bg-[#1A1714] px-3 py-3 text-xs text-stone-400">
                    {lang === 'vi'
                      ? '[KHÔNG TÌM THẤY KỸ NĂNG KHỚP TỪ KHÓA]'
                      : '[NO SKILLS MATCH CURRENT SEARCH]'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                      <div className="mb-2 text-[10px] font-bold uppercase text-emerald-400">
                        {lang === 'vi'
                          ? `[1. KỸ NĂNG CHỦ ĐỘNG (${activeSkillsList.length})]`
                          : `[1. ACTIVE SKILLS (${activeSkillsList.length})]`}
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                        {activeSkillsList.map((sk, idx) => renderSkillCard(sk, idx))}
                      </div>
                    </div>

                    <div className="border-t border-[#2E2720] pt-3 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                      <div className="mb-2 text-[10px] font-bold uppercase text-amber-400">
                        {lang === 'vi'
                          ? `[2. BỊ ĐỘNG & NỘI TẠI (${passiveSkillsList.length})]`
                          : `[2. PASSIVE SKILLS (${passiveSkillsList.length})]`}
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                        {passiveSkillsList.map((sk, idx) => renderSkillCard(sk, idx))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* NỘI DUNG CHI TIẾT KỸ NĂNG (GIỮ NGUYÊN 100% LAYOUT BÊN TRONG, CHIA CỘT 50% - 50%) */}
          <div className="my-auto w-full">
            {activeSkill ? (
              <div
                key={`${activeClass.code}-${activeSkillKey}`}
                className="animate-fade-slide-up grid grid-cols-1 bg-[#1B1815] lg:grid-cols-12"
              >
                <div
                  className={`space-y-4 p-5 ${
                    !hasActiveClip || expandVideo
                      ? 'lg:col-span-12'
                      : 'border-b-2 border-[#3A322A] lg:col-span-6 lg:border-b-0 lg:border-r-2'
                  }`}
                >
                  {/* Tiêu đề chiêu & bộ chọn cấp chiêu */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#332C25] pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span
                          style={{ backgroundColor: accentColor }}
                          className="px-2 py-0.5 font-bold uppercase text-white"
                        >
                          {lang === 'vi'
                            ? activeSkill.isPassive
                              ? '[BỊ ĐỘNG]'
                              : '[CHỦ ĐỘNG]'
                            : activeSkill.isPassive
                            ? '[PASSIVE]'
                            : '[ACTIVE]'}
                        </span>
                        <span className="border border-amber-700/60 bg-[#231D16] px-2 py-0.5 text-amber-300 tabular-nums">
                          {lang === 'vi'
                            ? `MỞ KHÓA Ở CẤP NHÂN VẬT ${unlockPlayerLevel}`
                            : `UNLOCKS AT CHARACTER LV.${unlockPlayerLevel}`}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-xl font-extrabold text-amber-50">
                        {activeSkill.name}
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {maxSkillLevel > 1 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="mr-1 font-mono text-[11px] font-bold uppercase text-stone-400">
                            {lang === 'vi' ? 'CẤP CHIÊU:' : 'SKILL LV:'}
                          </span>
                          {Array.from({ length: maxSkillLevel }, (_, i) => i + 1).map((lv) => (
                            <button
                              key={lv}
                              type="button"
                              onClick={() => setPreviewLevel(lv)}
                              style={
                                safePreviewLevel === lv
                                  ? { backgroundColor: accentColor, borderColor: accentColor }
                                  : undefined
                              }
                              className={`border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums transition-colors duration-150 ${
                                safePreviewLevel === lv
                                  ? 'text-white'
                                  : 'border-[#3A322A] bg-[#141210] text-stone-400 hover:text-white'
                              }`}
                            >
                              {lv}
                            </button>
                          ))}
                        </div>
                      )}

                      {!hasActiveClip && isAdmin && (
                        <button
                          type="button"
                          onClick={() => onOpenEditClass?.(activeClass)}
                          className="border border-stone-600 bg-[#141210] px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-stone-300 hover:border-amber-500 hover:text-amber-300"
                        >
                          {lang === 'vi' ? '[+ GẮN CLIP DEMO]' : '[+ ATTACH CLIP]'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Chỉ số chiến đấu cốt lõi */}
                  {visibleStatBoxes.length > 0 && (
                    <div
                      className={`grid gap-2.5 font-mono text-xs ${
                        visibleStatBoxes.length === 1
                          ? 'grid-cols-1 sm:max-w-xs'
                          : visibleStatBoxes.length === 2
                          ? 'grid-cols-2 sm:max-w-lg'
                          : 'grid-cols-3'
                      }`}
                    >
                      {visibleStatBoxes.map((box) => (
                        <div key={box.key} className="border border-[#3A322A] bg-[#141210] p-3">
                          <div className="text-[10px] uppercase text-stone-400">{box.label}</div>
                          <div
                            className={`mt-0.5 text-base font-extrabold tabular-nums ${box.colorClass}`}
                          >
                            {box.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Điều kiện kỹ năng tiên quyết */}
                  {Array.isArray(activeSkill.requiredSkills) &&
                    activeSkill.requiredSkills.length > 0 && (
                      <div className="border border-amber-700/60 bg-[#231D16] px-3 py-2 font-mono text-xs text-amber-200">
                        <span className="font-bold text-amber-400">
                          {lang === 'vi' ? '[YÊU CẦU TIÊN QUYẾT] ' : '[PREREQUISITES] '}
                        </span>
                        {activeSkill.requiredSkills
                          .map((req) => `${req.skillName || req.skillId} (Lv.${req.level})`)
                          .join(' + ')}
                      </div>
                    )}

                  {/* Mô tả tổng quan */}
                  <div className="space-y-2 text-sm leading-relaxed text-stone-200 whitespace-pre-line">
                    {skillDescParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>

                  {/* Khung trên: Tổng chỉ số đạt được tại cấp đang chọn */}
                  {currentLevelDesc && (
                    <div
                      style={{ borderLeftColor: accentColor }}
                      className="space-y-2 border border-[#332C25] border-l-4 bg-[#141210] p-3.5"
                    >
                      {levelBreakdown.header && (
                        <div
                          style={{ color: accentColor }}
                          className="font-mono text-xs font-bold uppercase"
                        >
                          [{levelBreakdown.header}]
                        </div>
                      )}
                      {levelBreakdown.items.length > 0 && (
                        <div className="flex flex-wrap gap-2 font-mono text-xs">
                          {levelBreakdown.items.map((item, iIdx) => (
                            <span
                              key={iIdx}
                              className="border border-[#3A322A] bg-[#1C1815] px-2.5 py-1 text-amber-100"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Khung dưới: So sánh Cũ (đỏ) -> Mới (xanh) so với cấp liền trước */}
                  {shouldShowPassiveBonuses && (
                    <div className="space-y-2">
                      {isDiffMode && (
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-stone-400">
                          {safePreviewLevel > 1
                            ? lang === 'vi'
                              ? `[SO SÁNH NÂNG CẤP: CẤP ${safePreviewLevel - 1} -> CẤP ${safePreviewLevel}]`
                              : `[UPGRADE COMPARISON: LV.${safePreviewLevel - 1} -> LV.${safePreviewLevel}]`
                            : lang === 'vi'
                            ? '[CHỈ SỐ KHỞI ĐIỂM (CẤP 1)]'
                            : '[INITIAL STATS (LV.1)]'}
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {activeSkill.passiveBonuses.map((bonus, bIdx) => {
                          const currVal = getPassiveBonusAtLevel(bonus, safePreviewLevel);
                          const prevVal =
                            safePreviewLevel > 1
                              ? getPassiveBonusAtLevel(bonus, safePreviewLevel - 1)
                              : 0;
                          const unit = bonus.unit || '';
                          const formatVal = (v) => `${v >= 0 ? '+' : ''}${v}${unit}`;

                          return (
                            <div
                              key={`${bonus.statName}-${bIdx}`}
                              className="flex items-center justify-between gap-2 border border-[#3A322A] bg-[#141210] px-3 py-2 font-mono text-xs"
                            >
                              <span className="text-stone-400">{bonus.statName}</span>

                              {!isDiffMode || safePreviewLevel === 1 ? (
                                <span className="shrink-0 font-bold text-emerald-400 tabular-nums">
                                  {formatVal(currVal)}
                                </span>
                              ) : currVal === prevVal ? (
                                <span className="shrink-0 font-bold text-stone-400 tabular-nums">
                                  {formatVal(currVal)}{' '}
                                  <span className="font-normal text-stone-500">
                                    ({lang === 'vi' ? 'Không đổi' : 'Unchanged'})
                                  </span>
                                </span>
                              ) : (
                                <span className="flex shrink-0 items-center gap-1.5 font-bold tabular-nums">
                                  <span className="text-rose-400">{formatVal(prevVal)}</span>
                                  <span className="text-stone-500">-&gt;</span>
                                  <span className="text-emerald-400">{formatVal(currVal)}</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Biến thể cơ chế / Nguyên tố / Dung hợp */}
                  {Array.isArray(activeSkill.subMechanics) &&
                    activeSkill.subMechanics.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
                          {lang === 'vi'
                            ? `[CƠ CHẾ & BIẾN THỂ (${activeSkill.subMechanics.length})]`
                            : `[MECHANICS & VARIANTS (${activeSkill.subMechanics.length})]`}
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {activeSkill.subMechanics.map((sub, sIdx) => (
                            <div
                              key={sub.code || `${sub.name}-${sIdx}`}
                              className="border border-[#3A322A] bg-[#141210] p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px]">
                                <span
                                  style={{ color: accentColor }}
                                  className="font-bold uppercase"
                                >
                                  {sub.tag
                                    ? `[${sub.tag}]`
                                    : lang === 'vi'
                                    ? '[BIẾN THỂ]'
                                    : '[VARIANT]'}
                                </span>
                                {sub.recipe && (
                                  <span className="border border-[#443B32] bg-[#1E1A16] px-1.5 py-0.5 text-[10px] text-amber-200">
                                    {sub.recipe}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-xs font-bold uppercase text-amber-50">
                                {sub.name}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-stone-400">
                                {sub.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* Cột Phải (50% chiều ngang): Clip minh họa */}
                {hasActiveClip && (
                  <div
                    className={`flex flex-col justify-between border-t-2 border-[#3A322A] bg-[#141210] p-5 lg:border-t-0 ${
                      expandVideo ? 'lg:col-span-12' : 'lg:col-span-6'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#2E2720] pb-2 font-mono text-[11px]">
                        <span className="font-bold uppercase text-amber-400">
                          {lang === 'vi' ? '[MINH HỌA THỰC CHIẾN]' : '[COMBAT DEMONSTRATION]'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandVideo((prev) => !prev)}
                          className="border border-[#443B32] bg-[#1E1A16] px-2 py-0.5 text-[10px] font-bold uppercase text-stone-300 hover:border-amber-500 hover:text-amber-300"
                        >
                          {expandVideo
                            ? lang === 'vi'
                              ? '[THU GỌN KHUNG]'
                              : '[COMPACT VIEW]'
                            : lang === 'vi'
                            ? '[PHÓNG TO CLIP]'
                            : '[EXPAND CLIP]'}
                        </button>
                      </div>

                      {renderSkillMedia()}

                      <div className="border border-[#2E2720] bg-[#1A1714] px-3 py-2 text-xs text-stone-300">
                        {clipSourceLabel}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center font-mono text-xs text-stone-500">
                {lang === 'vi'
                  ? '[CHƯA CÓ DỮ LIỆU KỸ NĂNG CHO HỆ PHÁI NÀY]'
                  : '[NO SKILL DATA FOR THIS CLASS]'}
              </div>
            )}
          </div>

          {/* THANH CHÂN TRANG SÂN KHẤU KỸ NĂNG */}
          {activeSkill && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#3A322A] bg-[#141210] px-4 py-2.5 font-mono text-[11px]">
              <div className="flex flex-wrap items-center gap-2 text-stone-400">
                <span style={{ color: accentColor }} className="font-bold uppercase">
                  [{activeClass.code} // {activeClass.name}]
                </span>
                <span className="hidden text-stone-600 sm:inline">|</span>
                <span className="hidden sm:inline">
                  {lang === 'vi'
                    ? '[← / →] ĐỔI CHIÊU  •  [ESC] HỒ SƠ CLASS'
                    : '[← / →] STEP SKILL  •  [ESC] CLASS DOSSIER'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {prevSkillObj && (
                  <button
                    type="button"
                    onClick={() => handleStepSkill(-1)}
                    className="border border-[#3A322A] bg-[#1C1815] px-2.5 py-1 text-stone-300 transition-colors hover:border-amber-500 hover:text-amber-300"
                  >
                    ◂ {prevSkillObj.skill.name}
                  </button>
                )}
                {nextSkillObj && (
                  <button
                    type="button"
                    onClick={() => handleStepSkill(1)}
                    className="border border-[#3A322A] bg-[#1C1815] px-2.5 py-1 text-stone-300 transition-colors hover:border-amber-500 hover:text-amber-300"
                  >
                    {nextSkillObj.skill.name} ▸
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}