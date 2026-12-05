import { Link } from 'react-router-dom';
import { formatDateTime } from '../../../utils/date.util';
import CurrencyDisplay from '../CurrencyDisplay';
import PlayerBadge from '../PlayerBadge';

export default function PlayerDossierCard({
  profile = {},
  fallbackUsername = '',
  activeSlot = 1,
  onSelectSlot,
  onSync,
  lang = 'vi',
}) {
  const rawStats = profile.attributes || profile.stats || {};
  const statEntries = Object.entries(rawStats).filter(
    ([, val]) => typeof val === 'number' || typeof val === 'string'
  );
  const cleanGuildTag = String(profile.guild?.tag || '').trim();

  return (
    <div className="space-y-3 border border-border-strong bg-surface p-3.5 font-mono text-xs sm:p-4">
      <div className="flex items-center justify-between border-b border-border-subtle pb-2">
        <span className="font-bold uppercase text-ink-primary">[CHARACTER DOSSIER]</span>
        {onSync && (
          <button
            type="button"
            onClick={onSync}
            className="border border-border-strong bg-canvas px-2 py-0.5 text-[10px] font-bold hover:bg-subheader"
          >
            [SYNC]
          </button>
        )}
      </div>

      <PlayerBadge
        player={{
          username: profile.username || fallbackUsername,
          uuid: profile.uuid,
          isVip: profile.isVip,
          adventurerRank:
            typeof profile.adventurerRank === 'object'
              ? profile.adventurerRank?.rank
              : profile.adventurerRank,
          guildTag: cleanGuildTag || undefined,
          role: profile.role,
        }}
        showUuid
      />

      <div className="grid grid-cols-1 gap-2 border-t border-border-subtle pt-2 tabular-nums sm:grid-cols-2">
        <div className="border border-border-subtle bg-canvas p-2">
          <div className="text-[10px] text-ink-secondary">CLASS // LEVEL</div>
          <div className="font-bold text-ink-primary">
            {String(profile.class || 'COMMONER').toUpperCase()} LV.{profile.level ?? 1}
          </div>
        </div>
        <div className="border border-border-subtle bg-canvas p-2">
          <div className="text-[10px] text-ink-secondary">SLOT BALANCE</div>
          <div className="mt-0.5">
            <CurrencyDisplay currency={profile.currency || 0} compact />
          </div>
        </div>
        <div className="border border-border-subtle bg-canvas p-2">
          <div className="text-[10px] text-ink-secondary">GUILD</div>
          <div className="truncate font-bold text-ink-primary">
            {profile.guild?.name ? (
              <Link
                to={`/guilds/${profile.guild.id || profile.guild._id}`}
                className="text-accent-emerald underline"
              >
                {cleanGuildTag ? `[${cleanGuildTag}] ` : ''}
                {profile.guild.name}
              </Link>
            ) : (
              'NONE'
            )}
          </div>
        </div>
        <div className="border border-border-subtle bg-canvas p-2">
          <div className="text-[10px] text-ink-secondary">VIP EXPIRES</div>
          <div className="font-bold text-ink-primary">
            {profile.isVip
              ? profile.vipExpiresAt
                ? formatDateTime(profile.vipExpiresAt, lang)
                : 'PERMANENT'
              : 'NO VIP'}
          </div>
        </div>
      </div>

      {statEntries.length > 0 && (
        <div className="border-t border-border-subtle pt-2">
          <div className="mb-1.5 text-[10px] font-bold uppercase text-ink-secondary">
            [CHARACTER ATTRIBUTES]
          </div>
          <div className="grid grid-cols-2 gap-1.5 tabular-nums sm:grid-cols-3">
            {statEntries.map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between gap-1 border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
              >
                <span className="truncate uppercase text-ink-secondary">{k}</span>
                <strong className="shrink-0 text-ink-primary">{v}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(profile.slotsSummary) && profile.slotsSummary.length > 0 && (
        <div className="border-t border-border-subtle pt-2">
          <div className="mb-1.5 text-[10px] font-bold uppercase text-ink-secondary">
            [CHARACTER SLOTS]
          </div>
          <div className="flex flex-wrap gap-1.5">
            {profile.slotsSummary
              .filter((s) => s.isCreated || Number(s.slot) === Number(activeSlot))
              .map((s) => (
                <button
                  key={s.slot}
                  type="button"
                  onClick={() => onSelectSlot?.(Number(s.slot))}
                  className={`border px-2.5 py-1 text-[11px] font-bold ${
                    Number(s.slot) === Number(activeSlot)
                      ? 'border-amber-500 bg-amber-500 text-[#141210]'
                      : 'border-border-strong bg-canvas text-ink-primary hover:bg-subheader'
                  }`}
                >
                  SLOT #{s.slot} (LV.{s.level ?? 1})
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}