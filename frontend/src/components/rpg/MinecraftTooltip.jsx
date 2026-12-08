import { resolveMinecraftColor } from '../../config/minecraftColors';

function formatMaterialFallback(type = '') {
  return String(type)
    .replace(/^minecraft:/i, '')
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : ''))
    .join(' ');
}

function resolveLoreLineColor(line) {
  const trimmed = String(line || '').trim();
  if (trimmed.startsWith('✦')) return '#E879F9';
  if (trimmed.startsWith('▶')) return '#D6D3D1';
  if (trimmed.startsWith('[ Phân loại:') || trimmed.startsWith('[ Category:')) return '#A8A29E';
  if (trimmed.includes('+') && trimmed.includes('%')) return '#FBBF24';
  return '#D6D3D1';
}

export default function MinecraftTooltip({ item, position }) {
  if (!item) return null;

  const titleText = item.displayName || formatMaterialFallback(item.type);
  const titleColor = resolveMinecraftColor(item.color, '#FDE68A');
  const loreLines = Array.isArray(item.lore) ? item.lore : [];
  const rpgItemId = item.tags?.rpg_item_id;

  const style = position
    ? {
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
      }
    : undefined;

  return (
    <div
      style={style}
      className="pointer-events-none z-50 min-w-[230px] max-w-[350px] border-2 border-amber-600/80 bg-[#12100E] p-3 text-left font-sans leading-snug"
    >
      <div style={{ color: titleColor }} className="text-[13px] font-bold tracking-tight">
        {titleText}
      </div>

      {loreLines.length > 0 && (
        <div className="mt-1.5 space-y-0.5 text-[12px]">
          {loreLines.map((line, idx) => {
            if (!line || line.trim() === '') {
              return <div key={idx} className="h-2" />;
            }
            return (
              <div
                key={idx}
                style={{ color: resolveLoreLineColor(line) }}
                className="whitespace-pre-wrap break-words"
              >
                {line}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-2 border-t border-[#2E2720] pt-1.5 font-mono text-[10px] text-stone-400">
        <div>{item.type}</div>
        {rpgItemId && <div className="text-emerald-400">id: {rpgItemId}</div>}
      </div>
    </div>
  );
}