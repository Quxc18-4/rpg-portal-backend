import { useEffect, useState } from 'react';
import { useLanguage } from '../../hooks/useLanguage';

const TELEMETRY_LOGS_VI = [
  'ĐANG ĐỒNG BỘ DỮ LIỆU THẾ GIỚI PAPERMC...',
  'GIẢI MÃ CẤU TRÚC KHO ĐỒ & CHỈ SỐ NHÂN VẬT...',
  'KẾT NỐI TRẠM RADAR & SỔ CÁI KINH TẾ...',
  'TẢI TÀI NGUYÊN SÂN KHẤU HỆ PHÁI...',
];

const TELEMETRY_LOGS_EN = [
  'SYNCING PAPERMC WORLD TELEMETRY...',
  'DECODING INVENTORY & CHARACTER ATTRIBUTES...',
  'ESTABLISHING RADAR & MARKET LEDGER LINK...',
  'LOADING CLASS THEATER ASSETS...',
];

export default function TacticalLoader({
  label,
  compact = false,
  className = '',
}) {
  const { lang } = useLanguage();
  const [logIndex, setLogIndex] = useState(0);

  const logs = lang === 'vi' ? TELEMETRY_LOGS_VI : TELEMETRY_LOGS_EN;

  useEffect(() => {
    if (compact) return undefined;
    const timer = setInterval(() => {
      setLogIndex((prev) => (prev + 1) % logs.length);
    }, 1400);
    return () => clearInterval(timer);
  }, [compact, logs.length]);

  if (compact) {
    return (
      <div
        className={`flex items-center justify-center gap-3 border border-border-strong bg-surface px-4 py-3 font-mono text-xs ${className}`}
      >
        <div className="flex h-4 items-end gap-0.5">
          {[0, 1, 2, 3, 4].map((bar) => (
            <span
              key={bar}
              style={{ animationDelay: `${bar * 110}ms` }}
              className="animate-eq-bar h-full w-1 bg-amber-500"
            />
          ))}
        </div>
        <span className="font-bold uppercase tracking-wider text-amber-400">
          [{label || (lang === 'vi' ? 'ĐANG TẢI DỮ LIỆU...' : 'LOADING DATA...')}]
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden border-2 border-border-strong bg-stage-dark p-8 font-mono ${className}`}
    >
      {/* Thanh laser quét liên tục trên đỉnh khung */}
      <div className="absolute top-0 left-0 h-[2px] w-full overflow-hidden bg-border-subtle">
        <div className="animate-tactical-scan h-full w-1/3 bg-amber-500" />
      </div>

      {/* 4 góc khung ngắm chiến thuật */}
      <span className="pointer-events-none absolute top-2 left-2 h-3 w-3 border-t-2 border-l-2 border-amber-500" />
      <span className="pointer-events-none absolute top-2 right-2 h-3 w-3 border-t-2 border-r-2 border-amber-500" />
      <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 border-accent-emerald" />
      <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 border-accent-emerald" />

      <div className="flex flex-col items-center justify-center gap-5 py-4 text-center">
        {/* Lõi hình học xoay ngược chiều */}
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="animate-spin-cw absolute inset-0 border-2 border-amber-500/80" />
          <div className="animate-spin-ccw absolute inset-2 border-2 border-accent-emerald" />
          <div className="h-3.5 w-3.5 animate-pulse bg-amber-400" />
        </div>

        {/* Dàn 12 cột sóng dữ liệu (Equalizer) */}
        <div className="flex h-6 items-end gap-1">
          {Array.from({ length: 12 }).map((_, idx) => (
            <span
              key={idx}
              style={{ animationDelay: `${idx * 75}ms` }}
              className={`animate-eq-bar h-full w-1.5 ${
                idx % 3 === 0 ? 'bg-accent-emerald' : 'bg-amber-500'
              }`}
            />
          ))}
        </div>

        {/* Nhãn chính + Dòng log chạy tự động */}
        <div className="space-y-1.5">
          <div className="text-sm font-bold uppercase tracking-widest text-ink-primary">
            [{label || (lang === 'vi' ? 'HỆ THỐNG ĐANG ĐỒNG BỘ' : 'SYSTEM SYNCHRONIZING')}]
          </div>
          <div className="text-[11px] text-amber-400">
            ▸ {logs[logIndex]}
            <span className="ml-1 inline-block animate-pulse text-accent-emerald">█</span>
          </div>
        </div>

        {/* Thanh tiến độ quét dưới đáy */}
        <div className="h-1.5 w-full max-w-xs overflow-hidden border border-border-strong bg-canvas">
          <div className="animate-tactical-scan h-full w-1/2 bg-accent-emerald" />
        </div>
      </div>
    </div>
  );
}