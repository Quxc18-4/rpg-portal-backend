import { useParams, Link, useNavigate } from 'react-router-dom';
import { playerApi } from '../../api/services/player.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import PlayerBadge from '../../components/rpg/PlayerBadge';
import StatusTag from '../../components/ui/StatusTag';

const ELEMENT_STYLES = {
  FIRE: 'border-red-700 bg-red-950/50 text-red-300',
  WATER: 'border-sky-700 bg-sky-950/50 text-sky-300',
  WIND: 'border-teal-700 bg-teal-950/50 text-teal-300',
  NATURE: 'border-emerald-700 bg-emerald-950/50 text-emerald-300',
  EARTH: 'border-amber-800 bg-amber-950/50 text-amber-300',
  LIGHTNING: 'border-yellow-600 bg-yellow-950/50 text-yellow-300',
  LIGHT: 'border-amber-400 bg-amber-950/40 text-amber-200',
  DARK: 'border-purple-700 bg-purple-950/50 text-purple-300',
};

const STAT_DEFS = [
  { key: 'STR', labelVi: 'SỨC MẠNH', labelEn: 'STRENGTH', color: 'text-red-400' },
  { key: 'INT', labelVi: 'TRÍ TUỆ', labelEn: 'INTELLIGENCE', color: 'text-sky-400' },
  { key: 'VIT', labelVi: 'THỂ LỰC', labelEn: 'VITALITY', color: 'text-emerald-400' },
  { key: 'AGI', labelVi: 'NHANH NHẸN', labelEn: 'AGILITY', color: 'text-amber-400' },
  { key: 'LUK', labelVi: 'MAY MẮN', labelEn: 'LUCK', color: 'text-purple-400' },
];

function resolveStringLabel(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') {
    return value.name || value.displayName || value.rank || value.id || fallback;
  }
  return String(value);
}

function formatSkillLabel(rawKey, classCode = '') {
  let clean = String(rawKey || '').trim();
  if (classCode) {
    const prefix = `${String(classCode).toLowerCase()}_`;
    if (clean.toLowerCase().startsWith(prefix)) {
      clean = clean.slice(prefix.length);
    }
  }
  return clean.replace(/_/g, ' ').toUpperCase();
}

function formatCompactNumber(num) {
  const n = Number(num || 0);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function PublicProfilePage() {
  const { username } = useParams();
  const { lang } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const {
    data: profile,
    loading,
    error,
  } = useAsyncData(() => playerApi.getPublicProfile(username), [username]);

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(isAuthenticated ? '/dashboard' : '/');
    }
  };

  if (loading) {
    return (
      <div className="border border-border-strong bg-surface p-8 text-center font-mono text-xs text-ink-secondary">
        [{lang === 'vi' ? 'ĐANG TRA CỨU HỒ SƠ NGƯỜI CHƠI...' : 'FETCHING PUBLIC DOSSIER...'}]
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="space-y-3 border border-accent-crimson bg-surface p-6">
        <div className="font-mono text-xs font-bold text-accent-crimson">
          [ERROR // {error?.message || 'PLAYER_NOT_FOUND'}]
        </div>
        <button
          type="button"
          onClick={handleGoBack}
          className="inline-block border border-border-strong bg-canvas px-3 py-1.5 font-mono text-xs font-semibold text-ink-primary hover:bg-subheader"
        >
          &lt; {lang === 'vi' ? 'QUAY LẠI' : 'GO BACK'}
        </button>
      </div>
    );
  }

  const rankObj =
    typeof profile.adventurerRank === 'object' && profile.adventurerRank !== null
      ? profile.adventurerRank
      : { rank: profile.adventurerRank || 'F-' };

  const resolvedUsername = profile.username || username;
  const isOwnProfile =
    profile.accessLevel === 'OWNER' ||
    (isAuthenticated &&
      user?.username &&
      String(user.username).toLowerCase() === String(resolvedUsername).toLowerCase());

  const playerIdentity = {
    username: resolvedUsername,
    uuid: profile.uuid,
    isVip: Boolean(profile.isVip),
    adventurerRank: rankObj.rank || 'F-',
    guildTag: profile.guild?.tag || profile.guildTag,
    role: profile.role,
  };

  const activeSlotNum = Number(profile.activeSlot ?? profile.selectedSlot ?? 1);
  const slotsSummary = Array.isArray(profile.slotsSummary) ? profile.slotsSummary : [];
  const activeSlotEntry =
    slotsSummary.find((s) => Number(s.slot) === activeSlotNum) ||
    slotsSummary.find((s) => s.isActive) ||
    {};

  const rawClassCode = resolveStringLabel(
    profile.class || activeSlotEntry.class || profile.className,
    'ADVENTURER'
  );
  const classLabel = rawClassCode.toUpperCase();
  const levelVal = profile.level ?? activeSlotEntry.level ?? 1;
  const expPercent = Math.max(0, Math.min(100, Number(profile.expProgressPercent ?? 0)));

  const elements = Array.isArray(profile.elements) ? profile.elements : [];
  const attributes =
    profile.attributes && typeof profile.attributes === 'object' ? profile.attributes : null;

  const skillsData =
    profile.skills_data && typeof profile.skills_data === 'object' ? profile.skills_data : {};
  const skillEntries =
    skillsData.levels && typeof skillsData.levels === 'object'
      ? Object.entries(skillsData.levels).sort((a, b) => Number(b[1]) - Number(a[1]))
      : [];
  const skillBinds =
    skillsData.binds && typeof skillsData.binds === 'object'
      ? Object.entries(skillsData.binds)
      : [];

  const createdSlots = slotsSummary.filter((s) => s.isCreated);
  const lastSeenRaw = profile.lastSeen || profile.lastOnlineAt || profile.updatedAt;

  return (
    <div className="animate-fade-slide-up space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-emerald">
            [PUBLIC DOSSIER // ADVENTURER RECORD]
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <PlayerBadge player={playerIdentity} linkToProfile={false} showUuid />
            {profile.accessLevel && (
              <StatusTag
                label={String(profile.accessLevel).toUpperCase()}
                variant={profile.accessLevel === 'OWNER' ? 'amber' : 'neutral'}
              />
            )}
            {profile.online !== undefined && (
              <StatusTag
                label={profile.online ? 'ONLINE' : 'OFFLINE'}
                variant={profile.online ? 'emerald' : 'neutral'}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={handleGoBack}
            className="border border-border-strong bg-canvas px-3 py-1.5 font-semibold text-ink-primary transition-colors hover:bg-subheader"
          >
            &lt; {lang === 'vi' ? 'QUAY LẠI' : 'BACK'}
          </button>

          {isOwnProfile && (
            <Link
              to="/dashboard"
              className="border border-border-strong bg-accent-emerald px-3 py-1.5 font-bold text-white transition-opacity hover:opacity-95"
            >
              {lang === 'vi' ? 'HỒ SƠ CÁ NHÂN >' : 'MY DASHBOARD >'}
            </Link>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 border border-border-strong bg-surface md:grid-cols-4">
        <div className="border-r border-b border-border-subtle p-3.5 md:border-b-0">
          <div className="font-mono text-[11px] uppercase text-ink-secondary">
            {lang === 'vi' ? 'HẠNG MẠO HIỂM' : 'ADVENTURER RANK'}
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-ink-primary tabular-nums">
            [{rankObj.rank || 'F-'}]
            {rankObj.reputation !== undefined && (
              <span className="ml-1.5 text-xs font-normal text-ink-secondary">
                ({Number(rankObj.reputation).toLocaleString()} REP)
              </span>
            )}
          </div>
          {rankObj.nextRank && rankObj.progressPercent !== undefined && (
            <div className="mt-1 font-mono text-[10px] text-ink-secondary tabular-nums">
              NEXT [{rankObj.nextRank}]: {rankObj.progressPercent}%
            </div>
          )}
        </div>

        <div className="border-b border-border-subtle p-3.5 md:border-r md:border-b-0">
          <div className="font-mono text-[11px] uppercase text-ink-secondary">
            {lang === 'vi' ? 'LỚP // CẤP ĐỘ' : 'CLASS // LEVEL'}
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-accent-emerald tabular-nums">
            {classLabel} — LV.{levelVal}
          </div>
          {profile.resource !== undefined && (
            <div className="mt-1 font-mono text-[10px] text-ink-secondary tabular-nums">
              MANA / ENERGY: {Number(profile.resource).toLocaleString()}
            </div>
          )}
        </div>

        <div className="border-r border-border-subtle p-3.5">
          <div className="font-mono text-[11px] uppercase text-ink-secondary">
            {lang === 'vi' ? 'BANG HỘI' : 'GUILD'}
          </div>
          <div className="mt-1 font-mono text-xs font-bold">
            {profile.guild ? (
              <Link
                to={`/guilds/${encodeURIComponent(profile.guild.id)}`}
                className="text-accent-emerald underline underline-offset-2"
              >
                {profile.guild.name} [{profile.guild.role || 'MEMBER'}]
              </Link>
            ) : (
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'ĐỘC HÀNH' : 'UNAFFILIATED'}
              </span>
            )}
          </div>
          {profile.guild?.level !== undefined && (
            <div className="mt-1 font-mono text-[10px] text-ink-secondary tabular-nums">
              GUILD LV.{profile.guild.level}
            </div>
          )}
        </div>

        <div className="p-3.5">
          <div className="font-mono text-[11px] uppercase text-ink-secondary">
            {lastSeenRaw
              ? lang === 'vi'
                ? 'HOẠT ĐỘNG GẦN NHẤT'
                : 'LAST SEEN'
              : lang === 'vi'
              ? 'TIẾN ĐỘ CẤP ĐỘ'
              : 'LEVEL PROGRESS'}
          </div>
          {lastSeenRaw ? (
            <div className="mt-1 font-mono text-xs text-ink-primary tabular-nums">
              {formatDateTime(lastSeenRaw, lang)}
            </div>
          ) : (
            <div className="mt-1 space-y-1 font-mono text-xs">
              <div className="font-bold text-ink-primary tabular-nums">
                {expPercent.toFixed(2)}%{' '}
                {profile.requiredExp > 0 && (
                  <span className="text-[10px] font-normal text-ink-secondary">
                    ({formatCompactNumber(profile.exp)} / {formatCompactNumber(profile.requiredExp)})
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full border border-border-subtle bg-canvas">
                <div
                  style={{ width: `${expPercent}%` }}
                  className="h-full bg-accent-emerald transition-[width] duration-300"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Build & Skills */}
      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        {/* Cột trái: Nguyên tố + Chỉ số thuộc tính + Danh sách Slot */}
        <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-6">
          {/* Nguyên tố */}
          <div className="space-y-2">
            <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
              [ELEMENTS // {lang === 'vi' ? 'NGUYÊN TỐ THỨC TỈNH' : 'AWAKENED ELEMENTS'}]
            </div>
            {elements.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 font-mono text-[11px] font-bold">
                {elements.map((el) => {
                  const key = String(el).toUpperCase();
                  const styleClass =
                    ELEMENT_STYLES[key] || 'border-border-strong bg-canvas text-ink-primary';
                  return (
                    <span key={key} className={`border px-2.5 py-1 uppercase ${styleClass}`}>
                      [{key}]
                    </span>
                  );
                })}
              </div>
            ) : (
              <div className="font-mono text-xs text-ink-secondary">
                [{lang === 'vi' ? 'CHƯA THỨC TỈNH NGUYÊN TỐ' : 'NO ELEMENTS AWAKENED'}]
              </div>
            )}
          </div>

          {/* Chỉ số thuộc tính */}
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="font-bold uppercase text-ink-primary">
                [ATTRIBUTES // {lang === 'vi' ? 'CHỈ SỐ THUỘC TÍNH' : 'BASE ATTRIBUTES'}]
              </span>
              {attributes?.unspent > 0 && (
                <span className="border border-amber-500/60 bg-canvas px-2 py-0.5 text-[10px] font-bold text-amber-400 tabular-nums">
                  UNSPENT: {Number(attributes.unspent).toLocaleString()} PTS
                </span>
              )}
            </div>

            {attributes ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {STAT_DEFS.map((st) => (
                  <div
                    key={st.key}
                    className="border border-border-subtle bg-canvas px-3 py-2 font-mono"
                  >
                    <div className="flex items-center justify-between text-[10px] text-ink-secondary">
                      <span className={`font-bold ${st.color}`}>{st.key}</span>
                      <span>{lang === 'vi' ? st.labelVi : st.labelEn}</span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-ink-primary tabular-nums">
                      {Number(attributes[st.key] ?? 0).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-border-subtle bg-canvas p-4 text-center font-mono text-xs text-ink-secondary">
                [{lang === 'vi' ? 'ẨN CHỈ SỐ THUỘC TÍNH' : 'ATTRIBUTES PRIVATE'}]
              </div>
            )}
          </div>

          {/* Danh sách Slot nhân vật */}
          {createdSlots.length > 0 && (
            <div className="space-y-2 border-t border-border-subtle pt-3">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-bold uppercase text-ink-primary">
                  [CHARACTER ROSTER // {lang === 'vi' ? 'DANH SÁCH NHÂN VẬT' : 'CHARACTER SLOTS'}]
                </span>
                <span className="text-[11px] text-ink-secondary tabular-nums">
                  [{createdSlots.length}/{profile.maxSlots ?? slotsSummary.length} SLOTS]
                </span>
              </div>

              <div className="space-y-1.5">
                {createdSlots.map((sl) => {
                  const isCurrent = Boolean(sl.isActive) || Number(sl.slot) === activeSlotNum;
                  return (
                    <div
                      key={sl.slot}
                      className={`flex items-center justify-between border px-3 py-2 font-mono text-xs ${
                        isCurrent
                          ? 'border-accent-emerald bg-canvas'
                          : 'border-border-subtle bg-canvas/70'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink-secondary">#{sl.slot}</span>
                        <span className="font-bold uppercase text-ink-primary">
                          {sl.class || 'ADVENTURER'}
                        </span>
                        {isCurrent && <StatusTag label="ACTIVE" variant="emerald" />}
                      </div>
                      <span className="font-bold text-accent-emerald tabular-nums">
                        LV.{sl.level ?? 1}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Cột phải: Kỹ năng & Combo Binds */}
        <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 font-mono text-xs">
            <span className="font-bold uppercase text-ink-primary">
              [SKILLS // {lang === 'vi' ? 'KỸ NĂNG ĐÃ HỌC' : 'LEARNED SKILLS'} (
              {skillEntries.length})]
            </span>
            {skillsData.sp !== undefined && (
              <span className="font-bold text-amber-400 tabular-nums">
                SP: {Number(skillsData.sp).toLocaleString()}
              </span>
            )}
          </div>

          {skillEntries.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {skillEntries.map(([skillKey, skillLv]) => (
                <div
                  key={skillKey}
                  className="flex items-center justify-between gap-2 border border-border-subtle bg-canvas px-3 py-2 font-mono text-xs"
                >
                  <span className="truncate font-semibold text-ink-primary">
                    {formatSkillLabel(skillKey, rawClassCode)}
                  </span>
                  <span className="shrink-0 font-bold text-accent-emerald tabular-nums">
                    LV.{skillLv}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-border-subtle bg-canvas p-6 text-center font-mono text-xs text-ink-secondary">
              [{lang === 'vi' ? 'CHƯA CÓ DỮ LIỆU KỸ NĂNG' : 'NO SKILL RECORDS'}]
            </div>
          )}

          {skillBinds.length > 0 && (
            <div className="space-y-2 border-t border-border-subtle pt-3">
              <div className="font-mono text-xs font-bold uppercase text-ink-primary">
                [COMBO BINDS // {lang === 'vi' ? 'TỔ HỢP PHÍM CHIÊU' : 'SKILL COMBOS'}]
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {skillBinds.map(([combo, skillKey]) => (
                  <div
                    key={combo}
                    className="flex items-center justify-between gap-2 border border-border-subtle bg-canvas px-3 py-2 font-mono text-xs"
                  >
                    <span className="border border-amber-500/60 px-1.5 py-0.5 text-[11px] font-bold text-amber-400">
                      {combo}
                    </span>
                    <span className="truncate font-semibold text-ink-primary">
                      {formatSkillLabel(skillKey, rawClassCode)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}