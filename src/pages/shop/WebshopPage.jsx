import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { shopApi } from '../../api/services/shop.api';
import { marketApi } from '../../api/services/market.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import StatusTag from '../../components/ui/StatusTag';
import DataTable from '../../components/ui/DataTable';
import SamplePaymentQrModal from './components/SamplePaymentQrModal';

const REFRESH_COOLDOWN_SECONDS = 5;

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} VNĐ`;
}

function translateShopError(err, lang) {
  const code = err?.response?.data?.message || err?.message || '';
  const upper = String(code).toUpperCase();

  if (upper.includes('VIP_PURCHASE_PENDING_IN_PROGRESS')) {
    return lang === 'vi'
      ? 'Bạn đang có một lệnh mua VIP bằng Vàng chờ server game trừ tiền. Vui lòng đợi vài giây.'
      : 'A Gold VIP purchase action is already queued in-game. Please wait a few seconds.';
  }
  if (upper.includes('SHOP_MAX_SLOTS_REACHED')) {
    return lang === 'vi'
      ? 'Tài khoản của bạn đã đạt giới hạn tối đa 10 Slot nhân vật.'
      : 'Your account has already reached the maximum of 10 character slots.';
  }
  if (upper.includes('SHOP_INVALID_PACKAGE')) {
    return lang === 'vi' ? 'Gói vật phẩm không hợp lệ.' : 'Invalid shop package.';
  }
  return code || 'ERROR';
}

export default function WebshopPage() {
  const { user, isAuthenticated } = useAuth();
  const { lang } = useLanguage();

  const [quantities, setQuantities] = useState({});
  const [creatingPkgId, setCreatingPkgId] = useState('');
  const [buyingGoldVip, setBuyingGoldVip] = useState(false);
  const [feedback, setFeedback] = useState(null); // { id, type: 'success' | 'queued' | 'error', text }
  const [activeQrOrder, setActiveQrOrder] = useState(null);
  const [refreshCooldown, setRefreshCooldown] = useState(0);
  const [ordersRevision, setOrdersRevision] = useState(0);

  const isAdmin = user?.role === 'ADMIN';

  const showFeedback = (type, text) => {
    setFeedback((prev) => ({
      id: (prev?.id || 0) + 1,
      type,
      text,
    }));
  };

  // Đếm ngược cooldown 5s cho nút làm mới danh sách đơn hàng
  useEffect(() => {
    if (refreshCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setRefreshCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [refreshCooldown]);

  // Tự ẩn banner thông báo giao dịch sau 12s
  useEffect(() => {
    if (!feedback) return undefined;
    const timer = setTimeout(() => {
      setFeedback(null);
    }, 12000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const {
    data: packagesData,
    loading: packagesLoading,
    error: packagesError,
  } = useAsyncData(() => shopApi.getPackages(), []);

  const { data: vipAccess, reload: reloadVipAccess } = useAsyncData(
    () => marketApi.getNpcLookupAccess(),
    [user?.uuid],
    { immediate: isAuthenticated }
  );

  const {
    data: myOrdersData,
    loading: myOrdersLoading,
    reload: reloadMyOrders,
  } = useAsyncData(() => shopApi.getMyOrders(), [user?.uuid], {
    immediate: isAuthenticated,
  });

  const packages = Array.isArray(packagesData) ? packagesData : [];
  const myOrders = Array.isArray(myOrdersData) ? myOrdersData : [];

  const getQtyForPkg = (pkg) => {
    if (pkg.type !== 'ITEM') return 1;
    return Math.min(20, Math.max(1, Number(quantities[pkg.id]) || 1));
  };

  const handleRefreshMyOrders = () => {
    if (myOrdersLoading || refreshCooldown > 0) return;
    setRefreshCooldown(REFRESH_COOLDOWN_SECONDS);
    setOrdersRevision((prev) => prev + 1);
    reloadMyOrders();
  };

  const handleCreateOrder = async (pkg) => {
    if (!isAuthenticated || creatingPkgId) return;
    setCreatingPkgId(pkg.id);
    setFeedback(null);

    try {
      const qty = getQtyForPkg(pkg);
      const res = await shopApi.createOrder({
        packageId: pkg.id,
        quantity: qty,
      });
      const created = res?.data ?? res;
      setActiveQrOrder(created);
      await reloadMyOrders();
    } catch (err) {
      showFeedback('error', translateShopError(err, lang));
    } finally {
      setCreatingPkgId('');
    }
  };

  const handlePurchaseVipWithGold = async () => {
    if (!isAuthenticated || buyingGoldVip) return;
    setBuyingGoldVip(true);
    setFeedback(null);

    try {
      const res = await shopApi.purchaseVipWithGold();
      const payload = res?.data ?? res;
      showFeedback(
        'queued',
        lang === 'vi'
          ? `Đã gửi lệnh trừ ${payload.goldCost} Vàng trong game để kích hoạt VIP ${payload.durationDays} ngày (ID: ${payload.actionId}). Vào game để nhận hiệu lực ngay.`
          : `Queued in-game deduction of ${payload.goldCost} Gold for ${payload.durationDays}-day VIP (Action: ${payload.actionId}).`
      );
    } catch (err) {
      showFeedback('error', translateShopError(err, lang));
    } finally {
      setBuyingGoldVip(false);
    }
  };

  const handleOrderUpdated = async (updatedOrder) => {
    await Promise.all([reloadMyOrders(), reloadVipAccess()]);
    if (updatedOrder && activeQrOrder?.orderCode === updatedOrder.orderCode) {
      setActiveQrOrder(updatedOrder);
    }
    if (String(updatedOrder?.status || '').toUpperCase() === 'PAID') {
      showFeedback(
        'success',
        lang === 'vi'
          ? `Đơn hàng ${updatedOrder.orderCode} (${updatedOrder.packageName}) đã thanh toán thành công và đang chuyển vào nhân vật.`
          : `Order ${updatedOrder.orderCode} (${updatedOrder.packageName}) is PAID and queued for in-game delivery.`
      );
    }
  };

  const myOrderColumns = [
    {
      key: 'orderCode',
      header: lang === 'vi' ? 'MÃ ĐƠN // THỜI GIAN' : 'ORDER CODE // TIME',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-xs tabular-nums">
          <div className="font-bold text-ink-primary">{row.orderCode}</div>
          <div className="text-[10px] text-ink-secondary">
            {formatDateTime(row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'packageName',
      header: lang === 'vi' ? 'GÓI VẬT PHẨM' : 'PACKAGE',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-sans text-sm font-bold text-ink-primary">{row.packageName}</div>
          <div className="text-[11px] text-ink-secondary">
            {row.packageId} &times; {row.quantity || 1}
          </div>
        </div>
      ),
    },
    {
      key: 'amountVnd',
      align: 'right',
      header: lang === 'vi' ? 'SỐ TIỀN' : 'AMOUNT',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">
          {formatVnd(row.amountVnd)}
        </span>
      ),
    },
    {
      key: 'status',
      align: 'right',
      header: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        return (
          <div className="flex flex-col items-end gap-1 font-mono text-xs">
            <StatusTag
              label={isPaid ? 'PAID' : 'PENDING'}
              variant={isPaid ? 'emerald' : 'amber'}
            />
            {isPaid && row.paidAt && (
              <span className="text-[10px] text-ink-secondary">
                {formatDateTime(row.paidAt, lang)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'action',
      align: 'right',
      header: lang === 'vi' ? 'THANH TOÁN' : 'ACTION',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        return (
          <button
            type="button"
            onClick={() => setActiveQrOrder(row)}
            className={`cursor-pointer border border-border-strong px-2.5 py-1 font-mono text-[11px] font-bold transition-colors duration-150 active:translate-y-px ${
              isPaid
                ? 'bg-canvas text-ink-primary hover:bg-subheader'
                : 'bg-accent-emerald text-white hover:bg-ink-primary'
            }`}
          >
            {isPaid
              ? lang === 'vi'
                ? '[HÓA ĐƠN]'
                : '[RECEIPT]'
              : lang === 'vi'
              ? '[MÃ QR]'
              : '[PAY QR]'}
          </button>
        );
      },
    },
  ];

  const isRefreshDisabled = myOrdersLoading || refreshCooldown > 0;

  return (
    <div className="animate-fade-slide-up space-y-5">
      {/* Header Webshop */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-accent-emerald">
            <span>[WEBSHOP // SERVER STORE &amp; VIP PRIVILEGES]</span>
            {vipAccess?.isVip && (
              <StatusTag label={`ACTIVE ${vipAccess.vipTier}`} variant="emerald" />
            )}
          </div>
          <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
            {lang === 'vi'
              ? 'CỬA HÀNG ĐẶC QUYỀN VIP & VẬT PHẨM HỖ TRỢ'
              : 'SERVER WEBSHOP & VIP MEMBERSHIP'}
          </h1>
          <div className="mt-1 font-mono text-xs text-ink-secondary">
            {lang === 'vi'
              ? 'Vật phẩm và đặc quyền được tự động chuyển thẳng vào nhân vật trong server qua hàng đợi Web Operator.'
              : 'Packages and items are automatically delivered to your in-game character via the Web Operator queue.'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {vipAccess?.isVip && vipAccess?.vipExpiresAt && (
            <div className="border border-border-strong bg-canvas px-3 py-1.5 text-[11px] tabular-nums">
              {lang === 'vi' ? 'Hạn VIP:' : 'VIP Expires:'}{' '}
              <strong className="text-accent-emerald">
                {formatDateTime(vipAccess.vipExpiresAt, lang)}
              </strong>
            </div>
          )}

          {isAdmin && (
            <Link
              to="/operator/shop-orders"
              className="border border-border-strong bg-accent-crimson px-3 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-ink-primary active:translate-y-px"
            >
              [{lang === 'vi' ? 'DOANH THU & DUYỆT ĐƠN >' : 'REVENUE & APPROVALS >'}]
            </Link>
          )}

          <Link
            to="/market/npc-lookup"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-semibold text-accent-amber transition-colors duration-150 hover:bg-subheader active:translate-y-px"
          >
            [VIP // {lang === 'vi' ? 'TRA CỨU NPC' : 'NPC LOCATOR'}]
          </Link>
        </div>
      </div>

      {/* Thông báo trạng thái giao dịch */}
      {feedback && (() => {
        const isError = feedback.type === 'error';
        const isQueued = feedback.type === 'queued';

        const bannerToneClass = isError
          ? 'border-accent-crimson text-accent-crimson'
          : isQueued
          ? 'border-accent-amber text-accent-amber'
          : 'border-accent-emerald text-accent-emerald';

        const statusBadge = isError
          ? lang === 'vi'
            ? 'LỖI'
            : 'ERROR'
          : isQueued
          ? lang === 'vi'
            ? 'HÀNG ĐỢI'
            : 'QUEUED'
          : lang === 'vi'
          ? 'THÀNH CÔNG'
          : 'SUCCESS';

        return (
          <div
            key={feedback.id || feedback.text}
            role="status"
            className={`animate-fade-slide-up flex items-start justify-between gap-3 border-2 bg-surface px-4 py-3 font-mono text-xs ${bannerToneClass}`}
          >
            <div className="min-w-0 flex-1 break-words leading-relaxed">
              <span className="font-bold">[{statusBadge}]</span>{' '}
              <span className="text-ink-primary">{feedback.text}</span>
            </div>

            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label={lang === 'vi' ? 'Đóng thông báo' : 'Dismiss notification'}
              className="shrink-0 cursor-pointer border border-border-strong bg-canvas px-2 py-0.5 text-[11px] font-bold text-ink-secondary transition-colors duration-150 hover:bg-subheader hover:text-ink-primary active:translate-y-px"
            >
              [X]
            </button>
          </div>
        );
      })()}

      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-subheader px-4 py-3 font-mono text-xs">
          <span className="text-ink-primary">
            {lang === 'vi'
              ? '[CHẾ ĐỘ XEM TRƯỚC]: Đăng nhập tài khoản đã liên kết nhân vật để tạo đơn nạp hoặc mua VIP bằng Vàng.'
              : '[PREVIEW MODE]: Sign in with a linked game account to create orders or purchase VIP with Gold.'}
          </span>
          <Link
            to="/login"
            className="border border-border-strong bg-ink-primary px-3.5 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px"
          >
            [{lang === 'vi' ? 'ĐĂNG NHẬP NGAY' : 'SIGN IN'}]
          </Link>
        </div>
      )}

      {/* Danh sách gói bán */}
      {packagesError && (
        <div className="animate-fade-slide-up border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
          [ERROR // {packagesError.message}]
        </div>
      )}

      {packagesLoading ? (
        <div className="relative overflow-hidden border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-border-subtle">
            <div className="animate-tactical-scan h-full w-1/3 bg-accent-emerald" />
          </div>
          [LOADING WEBSHOP PACKAGES...]
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {packages.map((pkg) => {
            const qty = getQtyForPkg(pkg);
            const totalVnd = Number(pkg.priceVnd || 0) * qty;
            const isVipPkg = pkg.type === 'VIP';
            const isItemPkg = pkg.type === 'ITEM';

            return (
              <div
                key={pkg.id}
                className={`animate-fade-slide-up flex flex-col justify-between border-2 bg-surface p-5 font-mono text-xs transition-colors duration-150 ${
                  isVipPkg
                    ? 'border-accent-amber hover:bg-stage-elevated'
                    : 'border-border-strong hover:border-accent-emerald'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <StatusTag
                        label={pkg.type}
                        variant={
                          isVipPkg ? 'amber' : pkg.type === 'SLOT' ? 'emerald' : 'neutral'
                        }
                      />
                      <span className="text-[11px] text-ink-secondary">{pkg.id}</span>
                    </div>

                    <span className="text-base font-bold text-accent-emerald tabular-nums">
                      {formatVnd(pkg.priceVnd)}
                      {isItemPkg ? ' / cái' : ''}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-sans text-base font-bold text-ink-primary">{pkg.name}</h2>
                    <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-secondary">
                      {pkg.description}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5 border-t border-border-subtle pt-3.5 tabular-nums">
                  {isItemPkg && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-secondary">
                        {lang === 'vi' ? 'Số lượng (1 - 20):' : 'Quantity (1 - 20):'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((prev) => ({
                              ...prev,
                              [pkg.id]: Math.max(1, qty - 1),
                            }))
                          }
                          className="cursor-pointer border border-border-strong bg-canvas px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-subheader active:translate-y-px"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={qty}
                          onChange={(e) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [pkg.id]: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                            }))
                          }
                          className="w-14 border border-border-strong bg-canvas py-0.5 text-center font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((prev) => ({
                              ...prev,
                              [pkg.id]: Math.min(20, qty + 1),
                            }))
                          }
                          className="cursor-pointer border border-border-strong bg-canvas px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-subheader active:translate-y-px"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!isAuthenticated || creatingPkgId === pkg.id}
                      onClick={() => handleCreateOrder(pkg)}
                      className="flex-1 cursor-pointer border border-border-strong bg-ink-primary px-4 py-2 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {creatingPkgId === pkg.id
                        ? '[CREATING ORDER...]'
                        : lang === 'vi'
                        ? `[MUA NGAY // ${formatVnd(totalVnd)}]`
                        : `[BUY NOW // ${formatVnd(totalVnd)}]`}
                    </button>

                    {pkg.goldPrice && (
                      <button
                        type="button"
                        disabled={!isAuthenticated || buyingGoldVip}
                        onClick={handlePurchaseVipWithGold}
                        className="cursor-pointer border border-border-strong bg-accent-amber px-3.5 py-2 font-bold text-white transition-colors duration-150 hover:bg-ink-primary active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {buyingGoldVip
                          ? '[QUEUING...]'
                          : lang === 'vi'
                          ? `[ĐỔI ${pkg.goldPrice} VÀNG]`
                          : `[PAY ${pkg.goldPrice} GOLD]`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lịch sử đơn hàng cá nhân */}
      {isAuthenticated && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs">
            <span className="font-bold uppercase text-ink-primary">
              [MY WEBSHOP ORDERS // {user?.username} ({myOrders.length})]
            </span>
            <button
              type="button"
              disabled={isRefreshDisabled}
              onClick={handleRefreshMyOrders}
              className={`relative cursor-pointer overflow-hidden border px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors duration-150 active:translate-y-px disabled:cursor-not-allowed ${
                refreshCooldown > 0
                  ? 'border-accent-amber/70 bg-canvas text-ink-secondary'
                  : 'border-border-strong bg-canvas text-ink-primary hover:bg-surface disabled:opacity-50'
              }`}
            >
              {refreshCooldown > 0 && (
                <span
                  aria-hidden="true"
                  style={{
                    width: `${(refreshCooldown / REFRESH_COOLDOWN_SECONDS) * 100}%`,
                  }}
                  className="pointer-events-none absolute inset-y-0 left-0 bg-accent-amber/15 transition-[width] duration-1000 linear"
                />
              )}
              <span className="relative z-10">
                {myOrdersLoading
                  ? lang === 'vi'
                    ? '[ĐANG TẢI...]'
                    : '[REFRESHING...]'
                  : refreshCooldown > 0
                  ? lang === 'vi'
                    ? `[LÀM MỚI (${refreshCooldown}S)]`
                    : `[REFRESH (${refreshCooldown}S)]`
                  : lang === 'vi'
                  ? '[LÀM MỚI]'
                  : '[REFRESH]'}
              </span>
            </button>
          </div>

          <DataTable
            columns={myOrderColumns}
            rows={myOrders}
            rowKey={(row, idx) => row.orderCode || idx}
            loading={myOrdersLoading}
            animateKey={`orders-r${ordersRevision}`}
          />
        </div>
      )}

      {/* Modal QR thanh toán mẫu */}
      {activeQrOrder && (
        <SamplePaymentQrModal
          key={activeQrOrder.orderCode}
          order={activeQrOrder}
          isAdmin={isAdmin}
          onClose={() => setActiveQrOrder(null)}
          onOrderUpdated={handleOrderUpdated}
          lang={lang}
        />
      )}
    </div>
  );
}