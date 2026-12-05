import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { marketApi } from '../../api/services/market.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import CurrencyDisplay from '../../components/rpg/CurrencyDisplay';
import StatusTag from '../../components/ui/StatusTag';
import PlayerBadge from '../../components/rpg/PlayerBadge';

export default function NpcLookupPage() {
  const { user } = useAuth();
  const { lang } = useLanguage();

  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [shopScope, setShopScope] = useState('ALL'); // 'ALL' | 'SYSTEM' | 'PLAYER'
  const [copiedKey, setCopiedKey] = useState('');
  const isStaff = user?.role === 'ADMIN' || user?.role === 'MODERATOR';

  const {
    data: accessData,
    loading: accessLoading,
    error: accessError,
  } = useAsyncData(() => marketApi.getNpcLookupAccess(), [user?.uuid]);

  const isVip = Boolean(accessData?.isVip);

  const {
    data: searchData,
    loading: searchLoading,
    error: searchError,
  } = useAsyncData(
    () => marketApi.searchNpcItems({ q: submittedQuery }),
    [submittedQuery, isVip],
    { immediate: Boolean(isVip && submittedQuery.length >= 2) }
  );

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed.length < 2) return;
    setSubmittedQuery(trimmed);
  };

  const handleCopyCoords = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const matchedItems = useMemo(() => {
    const rawItems = Array.isArray(searchData?.items) ? searchData.items : [];
    if (shopScope === 'ALL') return rawItems;

    return rawItems
      .map((item) => {
        const filteredSellers = (item.sellers || []).filter(
          (s) => s.shopType === shopScope
        );
        return { ...item, sellers: filteredSellers };
      })
      .filter((item) => item.sellers.length > 0);
  }, [searchData, shopScope]);

  return (
    <div className="animate-fade-slide-up space-y-4">
      {/* Header trang */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-accent-amber">
            <span>[MARKET // VIP RADAR &amp; NPC SHOP LOCATOR]</span>
            <StatusTag label={lang === 'vi' ? 'ĐỘC QUYỀN VIP' : 'VIP EXCLUSIVE'} variant="amber" />
          </div>
          <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
            {lang === 'vi'
              ? 'TRA CỨU NPC & TỌA ĐỘ CỬA HÀNG VẬT PHẨM'
              : 'NPC & MERCHANT ITEM LOCATOR'}
          </h1>
          <div className="mt-1 font-mono text-xs text-ink-secondary">
            {lang === 'vi'
              ? 'Quét toàn bộ NPC Hệ thống, Shop Người chơi, Waystone dịch chuyển và giá kinh tế biến động.'
              : 'Scan all System NPCs, Player Shops, Waystone teleports, and live global economy prices.'}
          </div>
        </div>

        <Link
          to="/market"
          className="border border-border-strong bg-canvas px-3 py-1.5 font-mono text-xs font-semibold text-ink-primary transition-colors duration-150 hover:bg-subheader active:translate-y-px"
        >
          &lt; {lang === 'vi' ? 'QUAY LẠI CHỢ ĐẤU GIÁ' : 'BACK TO AUCTIONS'}
        </Link>
      </div>

      {accessLoading ? (
        <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
          {lang === 'vi'
            ? '[ĐANG KIỂM TRA QUYỀN VIP...]'
            : '[VERIFYING VIP CLEARANCE...]'}
        </div>
      ) : accessError ? (
        <div className="animate-fade-slide-up border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
          [ERROR // {accessError.message}]
        </div>
      ) : !isVip ? (
        /* Màn chắn quyền truy cập VIP */
        <div className="animate-fade-slide-up space-y-4 border-2 border-accent-amber bg-surface p-6 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusTag
              label={lang === 'vi' ? '403 // YÊU CẦU QUYỀN VIP' : '403 // VIP PRIVILEGE REQUIRED'}
              variant="crimson"
            />
            <span className="font-bold uppercase text-ink-primary">
              {lang === 'vi'
                ? 'TÍNH NĂNG ĐỘC QUYỀN DÀNH CHO THÀNH VIÊN VIP'
                : 'EXCLUSIVE FEATURE FOR VIP MEMBERS'}
            </span>
          </div>

          <p className="leading-relaxed text-ink-secondary">
            {lang === 'vi'
              ? 'Hệ thống Radar NPC cho phép tìm chính xác NPC nào đang bán/thu mua vật phẩm, tọa độ X/Y/Z trong thế giới, mã Waystone dịch chuyển tới shop người chơi và tỷ lệ biến động giá toàn server.'
              : 'The NPC Radar reveals exact merchant NPCs selling or buying any item, world X/Y/Z coordinates, player shop Waystones, and live global economy price shifts.'}
          </p>

          <div className="grid gap-2.5 border border-border-strong bg-canvas p-4 sm:grid-cols-3">
            <div>
              <div className="font-bold text-accent-emerald">
                [01 // {lang === 'vi' ? 'TỌA ĐỘ CHÍNH XÁC' : 'EXACT COORDINATES'}]
              </div>
              <div className="mt-1 text-[11px] text-ink-secondary">
                {lang === 'vi'
                  ? 'Hiển thị World, X, Y, Z và vị trí Trang/Ô của từng NPC.'
                  : 'Displays World, X, Y, Z and exact Shop Page/Slot.'}
              </div>
            </div>
            <div>
              <div className="font-bold text-accent-emerald">[02 // WAYSTONE SHOP]</div>
              <div className="mt-1 text-[11px] text-ink-secondary">
                {lang === 'vi'
                  ? 'Kiểm tra trạng thái mở cửa & phí dịch chuyển tới shop người chơi.'
                  : 'Check online status & visit fee for player shop Waystones.'}
              </div>
            </div>
            <div>
              <div className="font-bold text-accent-emerald">
                [03 // {lang === 'vi' ? 'GIÁ KINH TẾ ĐỘNG' : 'DYNAMIC PRICING'}]
              </div>
              <div className="mt-1 text-[11px] text-ink-secondary">
                {lang === 'vi'
                  ? 'So sánh giá mua/bán thực tế và % biến động cung cầu.'
                  : 'Compare live buy/sell rates and supply-demand price shifts.'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <div className="text-[11px] text-ink-secondary">
              {user ? (
                <>
                  {lang === 'vi' ? 'Tài khoản hiện tại:' : 'Current account:'}{' '}
                  <strong className="text-ink-primary">{user.username}</strong> —{' '}
                  <span className="text-accent-crimson">
                    {lang === 'vi' ? 'CHƯA KÍCH HOẠT VIP' : 'NO ACTIVE VIP'}
                  </span>
                </>
              ) : (
                <span>
                  {lang === 'vi'
                    ? 'Bạn chưa đăng nhập tài khoản đã liên kết nhân vật.'
                    : 'You are not signed in.'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!user ? (
                <Link
                  to="/login"
                  className="border border-border-strong bg-ink-primary px-4 py-2 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px"
                >
                  [{lang === 'vi' ? 'ĐĂNG NHẬP TÀI KHOẢN VIP' : 'SIGN IN WITH VIP'}]
                </Link>
              ) : (
                <Link
                  to="/shop"
                  className="border border-border-strong bg-accent-amber px-4 py-2 font-bold text-white transition-colors duration-150 hover:bg-ink-primary active:translate-y-px"
                >
                  [{lang === 'vi' ? 'NÂNG CẤP GÓI VIP TẠI WEBSHOP' : 'UPGRADE VIP AT WEBSHOP'}]
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Giao diện tra cứu dành cho VIP / Staff */
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusTag label={`VIP ACCESS // ${accessData.vipTier}`} variant="emerald" />
              <span className="text-ink-primary">
                {lang === 'vi' ? 'Xin chào,' : 'Welcome,'}{' '}
                <strong>{user?.username}</strong>
              </span>
            </div>

            {accessData.vipExpiresAt && (
              <span className="text-[11px] text-ink-secondary tabular-nums">
                {lang === 'vi' ? 'Hiệu lực VIP đến:' : 'VIP valid until:'}{' '}
                <strong className="text-ink-primary">
                  {formatDateTime(accessData.vipExpiresAt, lang)}
                </strong>
              </span>
            )}
          </div>

          {/* Thanh tìm kiếm vật phẩm */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2 border border-border-strong bg-surface p-4 font-mono text-xs"
          >
            <span className="font-bold uppercase text-ink-primary">
              [{lang === 'vi' ? 'TÊN VẬT PHẨM' : 'ITEM QUERY'}]:
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                lang === 'vi'
                  ? 'Nhập tên vật phẩm cần tìm (có/không dấu, tối thiểu 2 ký tự)...'
                  : 'Search item name (min 2 chars)...'
              }
              className="min-w-[260px] flex-1 border border-border-strong bg-canvas px-3 py-1.5 text-xs text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
            />
            <button
              type="submit"
              disabled={searchInput.trim().length < 2 || searchLoading}
              className="cursor-pointer border border-border-strong bg-ink-primary px-4 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
            >
              {searchLoading
                ? lang === 'vi'
                  ? '[ĐANG QUÉT CỬA HÀNG...]'
                  : '[SCANNING SHOPS...]'
                : lang === 'vi'
                ? '[TRA CỨU NPC]'
                : '[LOCATE NPC]'}
            </button>
          </form>

          {searchError && (
            <div className="animate-fade-slide-up border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
              [ERROR // {searchError.message}]
            </div>
          )}

          {searchData && !searchLoading && (
            <div key={searchData.query} className="animate-fade-slide-up space-y-4">
              {/* Bộ lọc nguồn bán & tổng kết */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
                <div className="text-ink-secondary tabular-nums">
                  [{lang === 'vi' ? 'KẾT QUẢ' : 'RESULT'}]:{' '}
                  {lang === 'vi' ? 'Tìm thấy' : 'Found'}{' '}
                  <strong className="text-ink-primary">{matchedItems.length}</strong>{' '}
                  {lang === 'vi' ? 'vật phẩm khớp từ khóa' : 'matched items for'} &quot;
                  <strong className="text-ink-primary">{searchData.query}</strong>&quot;.
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'ALL', label: lang === 'vi' ? 'TẤT CẢ NGUỒN' : 'ALL SELLERS' },
                    { key: 'SYSTEM', label: lang === 'vi' ? 'NPC HỆ THỐNG' : 'SYSTEM NPC' },
                    {
                      key: 'PLAYER',
                      label: lang === 'vi' ? 'SHOP NGƯỜI CHƠI' : 'PLAYER SHOPS',
                    },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setShopScope(tab.key)}
                      className={`cursor-pointer border border-border-strong px-2.5 py-1 text-[11px] font-bold transition-colors duration-150 active:translate-y-px ${
                        shopScope === tab.key
                          ? 'bg-accent-emerald text-white'
                          : 'bg-canvas text-ink-primary hover:bg-subheader'
                      }`}
                    >
                      [{tab.label}]
                    </button>
                  ))}
                </div>
              </div>

              {matchedItems.length === 0 ? (
                <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
                  {lang === 'vi'
                    ? '[KHÔNG TÌM THẤY NPC NÀO ĐANG BÁN VẬT PHẨM NÀY]'
                    : '[NO NPC MERCHANTS FOUND FOR THIS QUERY]'}
                </div>
              ) : (
                <div className="space-y-4">
                  {matchedItems.map((item) => {
                    const pctChange = Number(item.pricing?.percentChange || 0);

                    return (
                      <div
                        key={item.itemId}
                        className="border border-border-strong bg-surface font-mono text-xs"
                      >
                        {/* Header từng vật phẩm khớp */}
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-strong bg-subheader p-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-sans text-base font-bold text-ink-primary">
                                {item.displayName || 'Unknown Item'}
                              </span>
                              <StatusTag
                                label={`${item.sellers.length} NPC`}
                                variant="emerald"
                              />
                            </div>

                            {isStaff && (
                              <div className="text-[11px] text-ink-secondary">
                                [STAFF] ID: <strong>{item.itemId}</strong> • {item.material}
                              </div>
                            )}

                            {Array.isArray(item.lore) && item.lore.length > 0 && (
                              <div className="mt-2 max-w-2xl border border-mc-tooltip-border bg-mc-tooltip-bg p-2.5 text-[11px] text-[#AAAAAA]">
                                {item.lore
                                  .filter((line) => typeof line === 'string' && line.trim())
                                  .map((line, lIdx) => (
                                    <div key={lIdx}>{line}</div>
                                  ))}
                              </div>
                            )}
                          </div>

                          {/* Bảng giá kinh tế */}
                          <div className="space-y-1 border border-border-strong bg-canvas p-3 text-right tabular-nums">
                            <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold uppercase text-ink-secondary">
                              <span>
                                {item.pricing?.source === 'GLOBAL_ECONOMY'
                                  ? lang === 'vi'
                                    ? 'GIÁ KINH TẾ ĐỘNG'
                                    : 'DYNAMIC ECONOMY'
                                  : lang === 'vi'
                                  ? 'GIÁ CỐ ĐỊNH SHOP'
                                  : 'STATIC SHOP PRICE'}
                              </span>
                              {pctChange !== 0 && (
                                <StatusTag
                                  label={`${pctChange > 0 ? '+' : ''}${pctChange}%`}
                                  variant={pctChange > 0 ? 'crimson' : 'emerald'}
                                />
                              )}
                            </div>

                            <div className="text-[11px]">
                              <span className="text-ink-secondary">
                                {lang === 'vi' ? 'MUA VÀO: ' : 'BUY: '}
                              </span>
                              <CurrencyDisplay
                                currency={item.pricing?.currentBuyPrice || 0}
                                compact
                              />
                            </div>

                            <div className="text-[11px]">
                              <span className="text-ink-secondary">
                                {lang === 'vi' ? 'BÁN RA: ' : 'SELL: '}
                              </span>
                              <CurrencyDisplay
                                currency={item.pricing?.currentSellPrice || 0}
                                compact
                              />
                            </div>
                          </div>
                        </div>

                        {/* Danh sách NPC & Tọa độ */}
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-border-strong bg-canvas text-[10px] uppercase text-ink-secondary">
                                <th className="px-4 py-2">
                                  {lang === 'vi' ? 'TÊN NPC // LOẠI SHOP' : 'NPC // SHOP TYPE'}
                                </th>
                                <th className="px-4 py-2">
                                  {lang === 'vi' ? 'TỌA ĐỘ THẾ GIỚI' : 'WORLD COORDINATES'}
                                </th>
                                <th className="px-4 py-2">
                                  {lang === 'vi' ? 'VỊ TRÍ TRONG SHOP' : 'SHOP SLOT'}
                                </th>
                                <th className="px-4 py-2">
                                  {lang === 'vi'
                                    ? 'WAYSTONE DỊCH CHUYỂN'
                                    : 'WAYSTONE TELEPORT'}
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {item.sellers.map((seller, idx) => {
                                const coordString = seller.location
                                  ? `${seller.location.world}: ${seller.location.x}, ${seller.location.y}, ${seller.location.z}`
                                  : '';
                                const copyId = `${item.itemId}-${seller.npcId}-${idx}`;

                                return (
                                  <tr
                                    key={copyId}
                                    className="border-b border-border-subtle transition-colors duration-150 last:border-b-0 hover:bg-canvas"
                                  >
                                    <td className="px-4 py-3">
                                      <div className="font-bold text-ink-primary">
                                        {seller.npcName || seller.npcId}
                                      </div>
                                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                        {seller.shopType === 'SYSTEM' ? (
                                          <StatusTag
                                            label={lang === 'vi' ? 'NPC HỆ THỐNG' : 'SYSTEM NPC'}
                                            variant="emerald"
                                          />
                                        ) : (
                                          <>
                                            <StatusTag
                                              label={
                                                lang === 'vi' ? 'SHOP NGƯỜI CHƠI' : 'PLAYER SHOP'
                                              }
                                              variant="amber"
                                            />
                                            {seller.ownerUsername && (
                                              <PlayerBadge
                                                player={{ username: seller.ownerUsername }}
                                              />
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </td>

                                    <td className="px-4 py-3 tabular-nums">
                                      {seller.location ? (
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="font-semibold text-ink-primary">
                                            [{seller.location.world}] {seller.location.x},{' '}
                                            {seller.location.y}, {seller.location.z}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleCopyCoords(copyId, coordString)}
                                            className={`cursor-pointer border border-border-strong px-1.5 py-0.5 text-[10px] font-bold transition-colors duration-150 active:translate-y-px ${
                                              copiedKey === copyId
                                                ? 'bg-accent-emerald text-white'
                                                : 'bg-canvas text-accent-emerald hover:bg-subheader'
                                            }`}
                                          >
                                            {copiedKey === copyId
                                              ? lang === 'vi'
                                                ? '[ĐÃ CHÉP]'
                                                : '[COPIED]'
                                              : lang === 'vi'
                                              ? '[SAO CHÉP]'
                                              : '[COPY]'}
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="text-ink-secondary">—</span>
                                      )}
                                    </td>

                                    <td className="px-4 py-3 tabular-nums text-ink-primary">
                                      {lang === 'vi'
                                        ? `Trang #${seller.page} — Ô #${seller.slot}`
                                        : `Page #${seller.page} — Slot #${seller.slot}`}
                                    </td>

                                    <td className="px-4 py-3 tabular-nums">
                                      {seller.waystone ? (
                                        <div className="space-y-1">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-bold text-ink-primary">
                                              {seller.waystone.name}
                                            </span>
                                            <StatusTag
                                              label={
                                                seller.waystone.isActive
                                                  ? lang === 'vi'
                                                    ? 'HOẠT ĐỘNG'
                                                    : 'ONLINE'
                                                  : lang === 'vi'
                                                  ? 'NGOẠI TUYẾN'
                                                  : 'OFFLINE'
                                              }
                                              variant={
                                                seller.waystone.isActive ? 'emerald' : 'crimson'
                                              }
                                            />
                                          </div>
                                          <div className="text-[11px] text-ink-secondary">
                                            ID: <strong>{seller.waystone.waystoneId}</strong> •{' '}
                                            {lang === 'vi' ? 'Phí:' : 'Fee:'}{' '}
                                            <CurrencyDisplay
                                              currency={
                                                seller.waystone.formattedVisitFee ||
                                                seller.waystone.visitFee ||
                                                0
                                              }
                                              compact
                                            />
                                          </div>
                                        </div>
                                      ) : (
                                        <span className="text-ink-secondary">
                                          {seller.shopType === 'SYSTEM'
                                            ? lang === 'vi'
                                              ? 'Khu vực Spawn / Thành thị'
                                              : 'Spawn / Town Hub'
                                            : '—'}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}