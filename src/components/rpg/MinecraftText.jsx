import { parseMinecraftSegments } from '../../utils/minecraftItem.util';

export default function MinecraftText({ text, defaultColor = '#F4F4F5', className = '' }) {
  const segments = parseMinecraftSegments(text, defaultColor);
  if (segments.length === 0) return null;

  return (
    <span className={className}>
      {segments.map((seg, idx) => (
        <span
          key={idx}
          style={{
            color: seg.color,
            fontWeight: seg.bold ? 700 : undefined,
            fontStyle: seg.italic ? 'italic' : undefined,
            textDecoration:
              [seg.underline ? 'underline' : '', seg.strikethrough ? 'line-through' : '']
                .filter(Boolean)
                .join(' ') || undefined,
          }}
        >
          {seg.text}
        </span>
      ))}
    </span>
  );
}