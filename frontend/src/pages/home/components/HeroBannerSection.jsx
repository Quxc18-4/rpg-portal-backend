import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../../hooks/useLanguage';
import { resolveMediaUrl } from '../../../api/services/content.api';

const SERVER_ADDRESS = import.meta.env.VITE_SERVER_IP || 'play.rpgcore.vn';

export default function HeroBannerSection({ featuredBannerUrl, classCount = 7, latestPatch = 'Patch 1.0' }) {
  const { lang } = useLanguage();
  const [copied, setCopied] = useState(false);

  const bannerSrc = resolveMediaUrl(featuredBannerUrl);

  const handleCopyIp = async () => {
    try {
      await navigator.clipboard.writeText(SERVER_ADDRESS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="relative overflow-hidden border-2 border-border-strong bg-[#141416] text-white">
      {/* Lớp ảnh nền shader chuyển động slowPanZoom */}
      {bannerSrc ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={bannerSrc}
            alt="World Shader Panorama"
            className="h-full w-full object-cover opacity-35 animate-slow-pan-zoom"
          />
        </div>
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-[#18181B]" />
      )}

      {/* Lớp phủ tối phẳng đảm bảo độ tương phản chữ sắc nét (không dùng gradient) */}
      <div className="pointer-events-none absolute inset-0 bg-[#141416]/75" />

      {/* Nội dung Hero */}
      <div className="relative z-10 grid grid-cols-1 gap-6 p-6 md:p-10 lg:grid-cols-12 lg:items-end">
        <div className="space-y-4 lg:col-span-8 animate-fade-slide-up">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="border border-accent-emerald bg-accent-emerald px-2.5 py-0.5 font-bold uppercase tracking-wider text-white">
              [PAPERMC 1.21.11 // LIVE]
            </span>
            <span className="border border-zinc-700 bg-[#18181B] px-2.5 py-0.5 uppercase text-zinc-300">
              [{latestPatch}]
            </span>
            <span className="border border-zinc-700 bg-[#18181B] px-2.5 py-0.5 uppercase text-zinc-300 tabular-nums">
              [{classCount} {lang === 'vi' ? 'HỆ PHÁI' : 'CLASSES'}]
            </span>
          </div>

          <h1 className="text-2xl font-extrabold uppercase tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
            {lang === 'vi'
              ? 'BIÊN NIÊN SỬ LÃNH THỔ & CHIẾN TRƯỜNG NGUYÊN TỐ'
              : 'REALM CHRONICLES & ELEMENTAL WARFARE'}
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            {lang === 'vi'
              ? 'Hệ sinh thái nhập vai chiến thuật: 7 hệ phái chuyên sâu, phản ứng nguyên tố đa tầng, săn quái phân vùng Stage 1–4, kinh tế đấu giá tự do và tranh đoạt lãnh thổ bang hội.'
              : 'Tactical RPG ecosystem: 7 deep combat classes, multi-elemental reactions, Stage 1–4 zone hunting, player-driven auction economy, and guild territory warfare.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/world"
              className="border-2 border-accent-emerald bg-accent-emerald px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-colors duration-150 hover:bg-transparent hover:text-white"
            >
              {lang === 'vi' ? '[BẢN ĐỒ LÃNH THỔ /WORLD >]' : '[WORLD ATLAS /WORLD >]'}
            </Link>
            <Link
              to="/market"
              className="border-2 border-zinc-500 bg-[#18181B] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-colors duration-150 hover:border-white hover:bg-white hover:text-[#141416]"
            >
              {lang === 'vi' ? '[CHỢ ĐẤU GIÁ /MARKET >]' : '[AUCTION HOUSE /MARKET >]'}
            </Link>
          </div>
        </div>

        {/* Khung thông tin kết nối Server */}
        <div className="border border-zinc-700 bg-[#18181B] p-4 lg:col-span-4 animate-fade-slide-up">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            <span>[SERVER CONNECTION]</span>
            <span className="font-bold text-emerald-400">[ONLINE]</span>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border border-zinc-700 bg-[#141416] px-3 py-2.5">
            <div>
              <div className="font-mono text-[10px] uppercase text-zinc-500">
                {lang === 'vi' ? 'ĐỊA CHỈ MÁY CHỦ (JAVA)' : 'SERVER ADDRESS (JAVA)'}
              </div>
              <div className="font-mono text-sm font-bold tracking-wide text-white tabular-nums">
                {SERVER_ADDRESS}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyIp}
              className="border border-zinc-600 bg-[#18181B] px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-zinc-200 transition-colors duration-150 hover:border-accent-emerald hover:bg-accent-emerald hover:text-white"
            >
              {copied
                ? lang === 'vi'
                  ? '[ĐÃ CHÉP]'
                  : '[COPIED]'
                : lang === 'vi'
                ? '[SAO CHÉP IP]'
                : '[COPY IP]'}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-800 pt-3 font-mono text-[11px]">
            <div>
              <div className="text-zinc-500">VERSION</div>
              <div className="font-bold text-zinc-200 tabular-nums">1.21.11</div>
            </div>
            <div>
              <div className="text-zinc-500">PLATFORM</div>
              <div className="font-bold text-zinc-200">PAPERMC</div>
            </div>
            <div>
              <div className="text-zinc-500">MODE</div>
              <div className="font-bold text-amber-400">SURVIVAL RPG</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}