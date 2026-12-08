import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { contentApi, resolveMediaUrl } from '../../../api/services/content.api';
import { useLanguage } from '../../../hooks/useLanguage';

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

function createEmptySkill(index = 1) {
  return {
    skillId: `custom_skill_${index}`,
    name: `Kỹ năng mới #${index}`,
    isPassive: false,
    maxLevel: 5,
    requiredPlayerLevel: 1,
    requiredSkills: [],
    requiredElements: [],
    weaponDamagePct: { base: 100, perLevel: 10, levelValues: [] },
    cooldown: { base: 10, perLevel: -0.5, levelValues: [] },
    resourceCost: { base: 30, perLevel: 5, levelValues: [] },
    passiveBonuses: [],
    subMechanics: [],
    description: '',
    levelDescriptions: [],
    clipType: 'NONE',
    clipUrl: '',
  };
}

function buildInitialClassForm(initialClass) {
  if (!initialClass) {
    return {
      code: '',
      name: '',
      roleTag: '',
      versionTag: 'patch_1.0',
      accentColor: '#0F766E',
      difficulty: 3,
      maxHealth: 1000,
      maxResource: 100,
      resourceType: 'STAMINA',
      bannerUrl: '',
      artworkUrl: '',
      lore: '',
      stats: { attack: 70, defense: 70, mobility: 70, control: 70 },
      order: 0,
      isActive: true,
      skills: [createEmptySkill(1)],
    };
  }

  return {
    code: initialClass.code || '',
    name: initialClass.name || '',
    roleTag: initialClass.roleTag || '',
    versionTag: initialClass.versionTag || 'patch_1.0',
    accentColor: initialClass.accentColor || '#0F766E',
    difficulty: initialClass.difficulty ?? 3,
    maxHealth: initialClass.maxHealth ?? 1000,
    maxResource: initialClass.maxResource ?? 100,
    resourceType: initialClass.resourceType || 'STAMINA',
    bannerUrl: initialClass.bannerUrl || '',
    artworkUrl: initialClass.artworkUrl || '',
    lore: initialClass.lore || '',
    stats: {
      attack: initialClass.stats?.attack ?? 70,
      defense: initialClass.stats?.defense ?? 70,
      mobility: initialClass.stats?.mobility ?? 70,
      control: initialClass.stats?.control ?? 70,
    },
    order: initialClass.order ?? 0,
    isActive: initialClass.isActive !== false,
    skills: Array.isArray(initialClass.skills)
      ? initialClass.skills.map((sk) => ({
          ...sk,
          weaponDamagePct: {
            base: sk.weaponDamagePct?.base ?? 0,
            perLevel: sk.weaponDamagePct?.perLevel ?? 0,
            levelValues: Array.isArray(sk.weaponDamagePct?.levelValues)
              ? [...sk.weaponDamagePct.levelValues]
              : [],
          },
          cooldown: {
            base: sk.cooldown?.base ?? 0,
            perLevel: sk.cooldown?.perLevel ?? 0,
            levelValues: Array.isArray(sk.cooldown?.levelValues)
              ? [...sk.cooldown.levelValues]
              : [],
          },
          resourceCost: {
            base: sk.resourceCost?.base ?? 0,
            perLevel: sk.resourceCost?.perLevel ?? 0,
            levelValues: Array.isArray(sk.resourceCost?.levelValues)
              ? [...sk.resourceCost.levelValues]
              : [],
          },
          clipType: sk.clipType || (sk.clipUrl ? 'LOCAL_VIDEO' : 'NONE'),
          clipUrl: sk.clipUrl || '',
        }))
      : [],
  };
}

function parseLevelValuesInput(raw) {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((num) => !Number.isNaN(num));
}

export default function ClassEditorModal({ initialClass = null, onClose, onSaved }) {
  const { lang } = useLanguage();
  const isEditMode = Boolean(initialClass?.code);

  const [form, setForm] = useState(() => buildInitialClassForm(initialClass));
  const [activeTab, setActiveTab] = useState('PROFILE');
  const [selectedSkillIdx, setSelectedSkillIdx] = useState(0);

  const [uploadState, setUploadState] = useState({
    target: '',
    progress: 0,
    error: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, submitting]);

  const safeSkillIdx = form.skills[selectedSkillIdx] ? selectedSkillIdx : 0;
  const activeSkill = form.skills[safeSkillIdx] || null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateStatField = (statKey, value) => {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    setForm((prev) => ({
      ...prev,
      stats: { ...prev.stats, [statKey]: clamped },
    }));
  };

  const updateActiveSkill = (patch) => {
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.map((sk, idx) => (idx === safeSkillIdx ? { ...sk, ...patch } : sk)),
    }));
  };

  const updateActiveSkillMetric = (metricKey, field, rawValue) => {
    if (!activeSkill) return;
    const currentMetric = activeSkill[metricKey] || { base: 0, perLevel: 0, levelValues: [] };
    if (field === 'levelValuesText') {
      updateActiveSkill({
        [metricKey]: {
          ...currentMetric,
          levelValues: parseLevelValuesInput(rawValue),
        },
      });
      return;
    }
    updateActiveSkill({
      [metricKey]: {
        ...currentMetric,
        [field]: Number(rawValue) || 0,
      },
    });
  };

  const handleUploadClassImage = async (file, assetType) => {
    if (!file) return;
    setUploadState({ target: assetType, progress: 1, error: '' });

    try {
      const res = await contentApi.uploadMedia(
        file,
        {
          version: form.versionTag || 'patch_1.0',
          scope: 'classes',
          classCode: (form.code || 'common').toLowerCase(),
          assetName: assetType,
        },
        (percent) => {
          setUploadState((prev) => ({ ...prev, progress: percent }));
        }
      );

      const payload = res?.data ?? res;
      const uploadedUrl = payload?.url || '';
      if (!uploadedUrl) {
        throw new Error('UPLOAD_NO_URL_RETURNED');
      }

      if (assetType === 'banner') {
        updateField('bannerUrl', uploadedUrl);
      } else {
        updateField('artworkUrl', uploadedUrl);
      }
      setUploadState({ target: '', progress: 0, error: '' });
    } catch (err) {
      setUploadState({
        target: '',
        progress: 0,
        error: err?.message || 'UPLOAD_FAILED',
      });
    }
  };

  const handleUploadSkillVideo = async (file) => {
    if (!file || !activeSkill) return;
    setUploadState({ target: `skill_${safeSkillIdx}`, progress: 1, error: '' });

    try {
      const res = await contentApi.uploadMedia(
        file,
        {
          version: form.versionTag || 'patch_1.0',
          scope: 'classes',
          classCode: (form.code || 'common').toLowerCase(),
          skillName: activeSkill.skillId || activeSkill.name || `skill_${safeSkillIdx + 1}`,
        },
        (percent) => {
          setUploadState((prev) => ({ ...prev, progress: percent }));
        }
      );

      const payload = res?.data ?? res;
      const uploadedUrl = payload?.url || '';
      if (!uploadedUrl) {
        throw new Error('UPLOAD_NO_URL_RETURNED');
      }

      updateActiveSkill({
        clipType: 'LOCAL_VIDEO',
        clipUrl: uploadedUrl,
      });
      setUploadState({ target: '', progress: 0, error: '' });
    } catch (err) {
      setUploadState({
        target: '',
        progress: 0,
        error: err?.message || 'UPLOAD_FAILED',
      });
    }
  };

  const handleAddSkill = () => {
    const nextIdx = form.skills.length;
    setForm((prev) => ({
      ...prev,
      skills: [...prev.skills, createEmptySkill(nextIdx + 1)],
    }));
    setSelectedSkillIdx(nextIdx);
  };

  const handleMoveSkill = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= form.skills.length) return;
    setForm((prev) => {
      const next = [...prev.skills];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, skills: next };
    });
    setSelectedSkillIdx(targetIndex);
  };

  const handleDeleteSkill = (index) => {
    if (form.skills.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.filter((_, idx) => idx !== index),
    }));
    setSelectedSkillIdx(Math.max(0, index - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const normalizedCode = String(form.code || '').trim().toUpperCase();
    if (!normalizedCode || !form.name.trim() || !form.roleTag.trim() || !form.lore.trim()) {
      setFormError(
        lang === 'vi'
          ? 'Vui lòng nhập đầy đủ Mã Class, Tên Class, Vai trò và Tiểu sử.'
          : 'Please complete Class Code, Name, Role Tag, and Lore.'
      );
      setActiveTab('PROFILE');
      return;
    }

    const sanitizedSkills = form.skills.map((sk, idx) => ({
      ...sk,
      skillId: String(sk.skillId || `${normalizedCode.toLowerCase()}_skill_${idx + 1}`).trim(),
      name: String(sk.name || `Skill ${idx + 1}`).trim(),
      description: String(sk.description || sk.name || 'Mô tả kỹ năng').trim(),
      clipType: sk.clipUrl ? sk.clipType || 'LOCAL_VIDEO' : 'NONE',
      clipUrl: String(sk.clipUrl || '').trim(),
    }));

    const payload = {
      ...form,
      code: normalizedCode,
      name: form.name.trim(),
      roleTag: form.roleTag.trim(),
      versionTag: form.versionTag.trim() || 'patch_1.0',
      lore: form.lore.trim(),
      difficulty: Number(form.difficulty) || 3,
      maxHealth: Number(form.maxHealth) || 1000,
      maxResource: Number(form.maxResource) || 100,
      order: Number(form.order) || 0,
      skills: sanitizedSkills,
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await contentApi.updateClass(normalizedCode, payload);
      } else {
        await contentApi.createClass(payload);
      }
      onSaved?.();
      onClose?.();
    } catch (err) {
      setFormError(err?.message || 'SAVE_CLASS_FAILED');
    } finally {
      setSubmitting(false);
    }
  };

  const renderSkillPreviewBox = () => {
    if (!activeSkill) return null;
    if (!activeSkill.clipUrl || activeSkill.clipType === 'NONE') {
      return (
        <div className="flex aspect-video w-full items-center justify-center border border-zinc-700 bg-[#141416] p-4 text-center font-mono text-[11px] text-zinc-400">
          [PREVIEW // CHƯA CÓ VIDEO MINH HỌA]
        </div>
      );
    }

    if (activeSkill.clipType === 'LOCAL_VIDEO') {
      const src = resolveMediaUrl(activeSkill.clipUrl);
      return (
        <div className="aspect-video w-full overflow-hidden border border-zinc-700 bg-black">
          <video
            key={src}
            src={src}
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

    const embed = extractYoutubeEmbedUrl(activeSkill.clipUrl);
    if (embed) {
      return (
        <div className="aspect-video w-full overflow-hidden border border-zinc-700 bg-black">
          <iframe
            key={embed}
            src={embed}
            title="YouTube Preview"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      );
    }

    return (
      <div className="flex aspect-video w-full items-center justify-center border border-amber-500 bg-[#141416] p-4 font-mono text-xs text-amber-400">
        [LINK YOUTUBE CHƯA HỢP LỆ]
      </div>
    );
  };

  return createPortal(
    <div
      onClick={() => {
        if (!submitting) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-slide-up flex max-h-[92vh] w-full max-w-5xl flex-col border-2 border-border-strong bg-surface text-ink-primary"
      >
        {/* Header Studio */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border-strong bg-[#141416] px-5 py-3 text-white">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
              [ADMIN MEDIA STUDIO // CLASS & SKILL CMS]
            </div>
            <h2 className="text-base font-extrabold uppercase">
              {isEditMode
                ? `${lang === 'vi' ? 'CHỈNH SỬA HỆ PHÁI' : 'EDIT CLASS'}: [${form.code}] ${form.name}`
                : lang === 'vi'
                ? 'TẠO HỆ PHÁI MỚI'
                : 'CREATE NEW CLASS'}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="border border-zinc-600 bg-[#18181B] px-3 py-1 font-mono text-xs font-bold uppercase text-zinc-200 hover:border-white hover:text-white"
          >
            [X {lang === 'vi' ? 'ĐÓNG' : 'CLOSE'}]
          </button>
        </div>

        {/* Thanh chuyển Tab */}
        <div className="flex border-b border-border-strong bg-subheader font-mono text-xs font-bold uppercase">
          <button
            type="button"
            onClick={() => setActiveTab('PROFILE')}
            className={`border-r border-border-strong px-4 py-2.5 transition-colors duration-150 ${
              activeTab === 'PROFILE'
                ? 'bg-surface text-accent-emerald'
                : 'text-ink-secondary hover:bg-canvas hover:text-ink-primary'
            }`}
          >
            {lang === 'vi' ? '[1. HỒ SƠ & MEDIA CLASS]' : '[1. PROFILE & MEDIA]'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SKILLS')}
            className={`border-r border-border-strong px-4 py-2.5 transition-colors duration-150 ${
              activeTab === 'SKILLS'
                ? 'bg-surface text-accent-emerald'
                : 'text-ink-secondary hover:bg-canvas hover:text-ink-primary'
            }`}
          >
            {lang === 'vi'
              ? `[2. BỘ KỸ NĂNG & CLIP (${form.skills.length})]`
              : `[2. SKILLS & CLIPS (${form.skills.length})]`}
          </button>
        </div>

        {/* Thông báo lỗi */}
        {(formError || uploadState.error) && (
          <div className="border-b border-accent-crimson bg-canvas px-5 py-2 font-mono text-xs font-semibold text-accent-crimson">
            [ERROR // {formError || uploadState.error}]
          </div>
        )}

        {/* Nội dung chính */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'PROFILE' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Cột trái: Form thông tin */}
              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      CLASS CODE *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isEditMode}
                      value={form.code}
                      onChange={(e) => updateField('code', e.target.value.toUpperCase())}
                      placeholder="MAGE"
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs font-bold uppercase text-ink-primary disabled:opacity-60"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      {lang === 'vi' ? 'TÊN HIỂN THỊ *' : 'DISPLAY NAME *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      placeholder="Pháp Sư"
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs font-semibold text-ink-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      {lang === 'vi' ? 'VAI TRÒ CHIẾN ĐẤU *' : 'ROLE TAG *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.roleTag}
                      onChange={(e) => updateField('roleTag', e.target.value)}
                      placeholder="Pháp Sư Nguyên Tố / Dồn Sát Thương"
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      VERSION TAG
                    </label>
                    <input
                      type="text"
                      value={form.versionTag}
                      onChange={(e) => updateField('versionTag', e.target.value)}
                      placeholder="patch_1.0"
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      ACCENT COLOR
                    </label>
                    <div className="mt-1 flex items-center border border-border-strong bg-canvas px-2 py-1">
                      <input
                        type="color"
                        value={form.accentColor}
                        onChange={(e) => updateField('accentColor', e.target.value)}
                        className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <input
                        type="text"
                        value={form.accentColor}
                        onChange={(e) => updateField('accentColor', e.target.value)}
                        className="ml-1.5 w-full bg-transparent font-mono text-xs uppercase text-ink-primary outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      DIFFICULTY (1-5)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={form.difficulty}
                      onChange={(e) => updateField('difficulty', e.target.value)}
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs tabular-nums text-ink-primary"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      ORDER
                    </label>
                    <input
                      type="number"
                      value={form.order}
                      onChange={(e) => updateField('order', e.target.value)}
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs tabular-nums text-ink-primary"
                    />
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="flex cursor-pointer items-center gap-2 font-mono text-xs font-bold uppercase text-ink-primary">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => updateField('isActive', e.target.checked)}
                        className="h-4 w-4 accent-accent-emerald"
                      />
                      <span>[HIỂN THỊ]</span>
                    </label>
                  </div>
                </div>

                {/* Chỉ số gốc classes.yml */}
                <div className="grid grid-cols-3 gap-3 border border-border-strong bg-canvas p-3">
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                      MAX HEALTH
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={form.maxHealth}
                      onChange={(e) => updateField('maxHealth', e.target.value)}
                      className="mt-1 w-full border border-border-strong bg-surface px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                      MAX RESOURCE
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={form.maxResource}
                      onChange={(e) => updateField('maxResource', e.target.value)}
                      className="mt-1 w-full border border-border-strong bg-surface px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                      RESOURCE TYPE
                    </label>
                    <select
                      value={form.resourceType}
                      onChange={(e) => updateField('resourceType', e.target.value)}
                      className="mt-1 w-full border border-border-strong bg-surface px-2.5 py-1.5 font-mono text-xs font-bold"
                    >
                      <option value="STAMINA">STAMINA</option>
                      <option value="MANA">MANA</option>
                      <option value="RAGE">RAGE</option>
                    </select>
                  </div>
                </div>

                {/* Chỉ số Radar 4 trục */}
                <div className="grid grid-cols-2 gap-3 border border-border-strong bg-canvas p-3 sm:grid-cols-4">
                  {[
                    { key: 'attack', label: 'ATTACK' },
                    { key: 'defense', label: 'DEFENSE' },
                    { key: 'mobility', label: 'MOBILITY' },
                    { key: 'control', label: 'CONTROL' },
                  ].map((st) => (
                    <div key={st.key}>
                      <label className="block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                        {st.label} (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.stats[st.key]}
                        onChange={(e) => updateStatField(st.key, e.target.value)}
                        className="mt-1 w-full border border-border-strong bg-surface px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums"
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                    {lang === 'vi' ? 'TIỂU SỬ & LỐI CHƠI (LORE) *' : 'CLASS LORE *'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={form.lore}
                    onChange={(e) => updateField('lore', e.target.value)}
                    className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-primary"
                  />
                </div>
              </div>

              {/* Cột phải: Media Uploader cho Banner & Artwork */}
              <div className="space-y-4 lg:col-span-5">
                {/* Banner Upload */}
                <div className="border border-border-strong bg-canvas p-3.5">
                  <div className="flex items-center justify-between font-mono text-xs font-bold uppercase">
                    <span>[BANNER TOÀN CẢNH (16:9)]</span>
                    {form.bannerUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('bannerUrl', '')}
                        className="text-accent-crimson hover:underline"
                      >
                        [XÓA]
                      </button>
                    )}
                  </div>

                  <div className="mt-2 aspect-[16/9] w-full overflow-hidden border border-border-strong bg-[#141416]">
                    {form.bannerUrl ? (
                      <img
                        src={resolveMediaUrl(form.bannerUrl)}
                        alt="Banner Preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-[11px] text-zinc-500">
                        [NO BANNER IMAGE]
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-2">
                    <label className="block cursor-pointer border border-border-strong bg-ink-primary px-3 py-2 text-center font-mono text-xs font-bold uppercase text-white hover:bg-accent-emerald">
                      <span>[CHỌN ẢNH BANNER TỪ MÁY (.PNG/.JPG/.WEBP)]</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          handleUploadClassImage(f, 'banner');
                        }}
                      />
                    </label>

                    {uploadState.target === 'banner' && (
                      <div className="space-y-1 font-mono text-[11px]">
                        <div className="flex justify-between text-accent-emerald">
                          <span>UPLOADING BANNER...</span>
                          <span className="tabular-nums">{uploadState.progress}%</span>
                        </div>
                        <div className="h-2 w-full border border-border-strong bg-surface">
                          <div
                            style={{ width: `${uploadState.progress}%` }}
                            className="h-full bg-accent-emerald transition-[width] duration-150"
                          />
                        </div>
                      </div>
                    )}

                    <input
                      type="text"
                      value={form.bannerUrl}
                      onChange={(e) => updateField('bannerUrl', e.target.value)}
                      placeholder="/uploads/img/patch_1.0/classes/..."
                      className="w-full border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary"
                    />
                  </div>
                </div>

                {/* Artwork Upload */}
                <div className="border border-border-strong bg-canvas p-3.5">
                  <div className="flex items-center justify-between font-mono text-xs font-bold uppercase">
                    <span>[ẢNH ĐẠI DIỆN / ARTWORK (1:1)]</span>
                    {form.artworkUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('artworkUrl', '')}
                        className="text-accent-crimson hover:underline"
                      >
                        [XÓA]
                      </button>
                    )}
                  </div>

                  <div className="mt-2 flex items-center gap-3">
                    <div className="aspect-square w-28 shrink-0 overflow-hidden border border-border-strong bg-[#141416]">
                      {form.artworkUrl ? (
                        <img
                          src={resolveMediaUrl(form.artworkUrl)}
                          alt="Artwork Preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[10px] text-zinc-500">
                          [NO ART]
                        </div>
                      )}
                    </div>

                    <div className="flex-1 space-y-2">
                      <label className="block cursor-pointer border border-border-strong bg-ink-primary px-3 py-2 text-center font-mono text-xs font-bold uppercase text-white hover:bg-accent-emerald">
                        <span>[CHỌN ARTWORK TỪ MÁY]</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleUploadClassImage(f, 'artwork');
                          }}
                        />
                      </label>

                      {uploadState.target === 'artwork' && (
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="flex justify-between text-accent-emerald">
                            <span>UPLOADING ARTWORK...</span>
                            <span className="tabular-nums">{uploadState.progress}%</span>
                          </div>
                          <div className="h-2 w-full border border-border-strong bg-surface">
                            <div
                              style={{ width: `${uploadState.progress}%` }}
                              className="h-full bg-accent-emerald transition-[width] duration-150"
                            />
                          </div>
                        </div>
                      )}

                      <input
                        type="text"
                        value={form.artworkUrl}
                        onChange={(e) => updateField('artworkUrl', e.target.value)}
                        placeholder="/uploads/img/patch_1.0/classes/..."
                        className="w-full border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* TAB 2: QUẢN LÝ BỘ KỸ NĂNG & UPLOAD CLIP */
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Cột trái: Danh sách kỹ năng */}
              <div className="border border-border-strong bg-canvas lg:col-span-4">
                <div className="flex items-center justify-between border-b border-border-strong bg-subheader px-3 py-2">
                  <span className="font-mono text-[11px] font-bold uppercase">
                    [DANH SÁCH KỸ NĂNG]
                  </span>
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="border border-border-strong bg-accent-emerald px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-white"
                  >
                    [+ THÊM]
                  </button>
                </div>

                <div className="max-h-[480px] divide-y divide-border-subtle overflow-y-auto">
                  {form.skills.map((sk, idx) => {
                    const selected = idx === safeSkillIdx;
                    const hasMedia = Boolean(sk.clipUrl && sk.clipType !== 'NONE');
                    return (
                      <div
                        key={`${sk.skillId}-${idx}`}
                        onClick={() => setSelectedSkillIdx(idx)}
                        className={`cursor-pointer px-3 py-2.5 transition-colors duration-150 ${
                          selected
                            ? 'border-l-4 border-l-accent-emerald bg-surface'
                            : 'hover:bg-surface/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                          <span className="font-bold text-ink-secondary">
                            #{idx + 1} • {sk.isPassive ? '[PASSIVE]' : '[ACTIVE]'}
                          </span>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            {hasMedia && (
                              <span className="bg-accent-emerald px-1 text-white">[CLIP]</span>
                            )}
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveSkill(idx, -1)}
                              className="border border-border-subtle px-1 disabled:opacity-40"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={idx === form.skills.length - 1}
                              onClick={() => handleMoveSkill(idx, 1)}
                              className="border border-border-subtle px-1 disabled:opacity-40"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              disabled={form.skills.length <= 1}
                              onClick={() => handleDeleteSkill(idx)}
                              className="border border-accent-crimson px-1 text-accent-crimson disabled:opacity-40"
                            >
                              X
                            </button>
                          </div>
                        </div>
                        <div className="mt-1 text-xs font-bold text-ink-primary">{sk.name}</div>
                        <div className="font-mono text-[10px] text-ink-secondary">{sk.skillId}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Cột phải: Chỉnh sửa kỹ năng & Clip Media Studio */}
              {activeSkill && (
                <div className="space-y-4 lg:col-span-8">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                        SKILL ID
                      </label>
                      <input
                        type="text"
                        value={activeSkill.skillId}
                        onChange={(e) => updateActiveSkill({ skillId: e.target.value })}
                        className="mt-1 w-full border border-border-strong bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink-primary"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                        {lang === 'vi' ? 'TÊN KỸ NĂNG *' : 'SKILL NAME *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={activeSkill.name}
                        onChange={(e) => updateActiveSkill({ name: e.target.value })}
                        className="mt-1 w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs font-bold text-ink-primary"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                        MAX LEVEL
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={activeSkill.maxLevel}
                        onChange={(e) =>
                          updateActiveSkill({ maxLevel: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="mt-1 w-full border border-border-strong bg-canvas px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                        REQ PLAYER LV
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={activeSkill.requiredPlayerLevel}
                        onChange={(e) =>
                          updateActiveSkill({
                            requiredPlayerLevel: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="mt-1 w-full border border-border-strong bg-canvas px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div className="flex items-end pb-1.5">
                      <label className="flex cursor-pointer items-center gap-2 font-mono text-xs font-bold uppercase">
                        <input
                          type="checkbox"
                          checked={Boolean(activeSkill.isPassive)}
                          onChange={(e) => updateActiveSkill({ isPassive: e.target.checked })}
                          className="h-4 w-4 accent-accent-emerald"
                        />
                        <span>[IS PASSIVE]</span>
                      </label>
                    </div>
                  </div>

                  {/* Thông số Scaling */}
                  <div className="grid grid-cols-1 gap-2.5 border border-border-strong bg-canvas p-3 sm:grid-cols-3">
                    {[
                      { key: 'weaponDamagePct', label: 'SÁT THƯƠNG (%)' },
                      { key: 'cooldown', label: 'HỒI CHIÊU (S)' },
                      { key: 'resourceCost', label: 'TIÊU HAO RESOURCE' },
                    ].map((m) => {
                      const metric = activeSkill[m.key] || { base: 0, perLevel: 0, levelValues: [] };
                      return (
                        <div key={m.key} className="space-y-1.5 border border-border-subtle bg-surface p-2">
                          <div className="font-mono text-[10px] font-bold uppercase text-accent-emerald">
                            {m.label}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <div>
                              <span className="block font-mono text-[9px] text-ink-secondary">BASE</span>
                              <input
                                type="number"
                                step="any"
                                value={metric.base}
                                onChange={(e) =>
                                  updateActiveSkillMetric(m.key, 'base', e.target.value)
                                }
                                className="w-full border border-border-strong bg-canvas px-1.5 py-1 font-mono text-xs tabular-nums"
                              />
                            </div>
                            <div>
                              <span className="block font-mono text-[9px] text-ink-secondary">PER LV</span>
                              <input
                                type="number"
                                step="any"
                                value={metric.perLevel}
                                onChange={(e) =>
                                  updateActiveSkillMetric(m.key, 'perLevel', e.target.value)
                                }
                                className="w-full border border-border-strong bg-canvas px-1.5 py-1 font-mono text-xs tabular-nums"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                      {lang === 'vi' ? 'MÔ TẢ KỸ NĂNG *' : 'SKILL DESCRIPTION *'}
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={activeSkill.description}
                      onChange={(e) => updateActiveSkill({ description: e.target.value })}
                      className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-primary"
                    />
                  </div>

                  {/* Skill Clip Media Studio */}
                  <div className="border-2 border-border-strong bg-[#141416] p-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                      <span className="font-mono text-xs font-bold uppercase text-amber-400">
                        [SKILL CLIP STUDIO // {activeSkill.name}]
                      </span>

                      <div className="flex border border-zinc-700 font-mono text-[11px] font-bold uppercase">
                        <button
                          type="button"
                          onClick={() => updateActiveSkill({ clipType: 'LOCAL_VIDEO' })}
                          className={`border-r border-zinc-700 px-2.5 py-1 ${
                            activeSkill.clipType === 'LOCAL_VIDEO'
                              ? 'bg-accent-emerald text-white'
                              : 'bg-[#18181B] text-zinc-400 hover:text-white'
                          }`}
                        >
                          [UPLOAD FILE LOCAL]
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveSkill({ clipType: 'YOUTUBE' })}
                          className={`border-r border-zinc-700 px-2.5 py-1 ${
                            activeSkill.clipType === 'YOUTUBE'
                              ? 'bg-accent-emerald text-white'
                              : 'bg-[#18181B] text-zinc-400 hover:text-white'
                          }`}
                        >
                          [DÁN LINK YOUTUBE]
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveSkill({ clipType: 'NONE', clipUrl: '' })}
                          className={`px-2.5 py-1 ${
                            activeSkill.clipType === 'NONE'
                              ? 'bg-zinc-700 text-white'
                              : 'bg-[#18181B] text-zinc-400 hover:text-white'
                          }`}
                        >
                          [TẮT CLIP]
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 space-y-3">
                      {activeSkill.clipType === 'LOCAL_VIDEO' && (
                        <div className="space-y-2">
                          <label className="block cursor-pointer border border-accent-emerald bg-[#18181B] px-3 py-2 text-center font-mono text-xs font-bold uppercase text-emerald-400 hover:bg-accent-emerald hover:text-white">
                            <span>[CHỌN VIDEO DEMO TỪ MÁY (.MP4 / .WEBM — TỐI ĐA 60MB)]</span>
                            <input
                              type="file"
                              accept="video/mp4,video/webm"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                handleUploadSkillVideo(f);
                              }}
                            />
                          </label>

                          {uploadState.target === `skill_${safeSkillIdx}` && (
                            <div className="space-y-1 font-mono text-[11px]">
                              <div className="flex justify-between text-emerald-400">
                                <span>UPLOADING SKILL CLIP...</span>
                                <span className="tabular-nums">{uploadState.progress}%</span>
                              </div>
                              <div className="h-2 w-full border border-zinc-700 bg-[#18181B]">
                                <div
                                  style={{ width: `${uploadState.progress}%` }}
                                  className="h-full bg-accent-emerald transition-[width] duration-150"
                                />
                              </div>
                            </div>
                          )}

                          <input
                            type="text"
                            value={activeSkill.clipUrl}
                            onChange={(e) => updateActiveSkill({ clipUrl: e.target.value })}
                            placeholder="/uploads/video/patch_1.0/classes/..."
                            className="w-full border border-zinc-700 bg-[#18181B] px-2.5 py-1.5 font-mono text-[11px] text-zinc-300"
                          />
                        </div>
                      )}

                      {activeSkill.clipType === 'YOUTUBE' && (
                        <div>
                          <label className="block font-mono text-[11px] uppercase text-zinc-400">
                            YOUTUBE URL (WATCH / YOUTU.BE / SHORTS)
                          </label>
                          <input
                            type="url"
                            value={activeSkill.clipUrl}
                            onChange={(e) => updateActiveSkill({ clipUrl: e.target.value })}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="mt-1 w-full border border-zinc-700 bg-[#18181B] px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                      )}

                      {renderSkillPreviewBox()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 border-t-2 border-border-strong bg-subheader px-5 py-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="border border-border-strong bg-surface px-4 py-2 font-mono text-xs font-bold uppercase text-ink-primary hover:bg-canvas"
          >
            {lang === 'vi' ? '[HỦY BỎ]' : '[CANCEL]'}
          </button>
          <button
            type="submit"
            disabled={submitting || Boolean(uploadState.target)}
            className="border border-border-strong bg-accent-emerald px-5 py-2 font-mono text-xs font-bold uppercase text-white hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? lang === 'vi'
                ? 'ĐANG LƯU...'
                : 'SAVING...'
              : lang === 'vi'
              ? '[LƯU HỆ PHÁI >]'
              : '[SAVE CLASS >]'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}