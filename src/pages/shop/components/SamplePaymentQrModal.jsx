import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { shopApi } from '../../../api/services/shop.api';
import { formatDateTime } from '../../../utils/date.util';
import StatusTag from '../../../components/ui/StatusTag';

const STATUS_CHECK_COOLDOWN_SECONDS = 5;

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} VNĐ`;
}

// Ma trận QR mẫu 21x21 cố định cho giai đoạn thử nghiệm giao diện
const SAMPLE_QR_MATRIX = [
  '111111101010101111111',
  '100000100110001000001',
  '101110101101101011101',
  '101110100010101011101',
  '101110101011001011101',
  '100000100100101000001',
  '111111101010101111111',
  '000000001101000000000',
  '101101110010111010110',
  '010010001101000101001',
  '111011110110111011101',
  '001100011001001100110',
  '101011100110110110101',
  '000000001011001010010',
  '111111101100111011101',
  '100000100011000100010',
  '101110101110111010111',
  '101110100101001011000',
  '101110101011101100111',
  '100000100100010010100',
  '111111101110111011111',
];

export default function SamplePaymentQrModal({
  order,
  isAdmin = false,
  onClose,
  onOrderUpdated,
  lang = 'vi',
}) {
  const [copiedField, setCopiedField] = useState('');
  const [approving, setApproving] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [checkCooldown, setCheckCooldown] = useState(0);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  // Đếm ngược cooldown 5s cho nút kiểm tra trạng thái đơn
  useEffect(() => {
    if (checkCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCheckCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [checkCooldown]);

  // Khóa cuộn nền & hỗ trợ phím ESC đóng modal
  useEffect(() => {
    if (!order) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !approving) {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [order, approving, onClose]);

  if (!order) return null;

  const isPaid = String(order.status || '').toUpperCase() === 'PAID';
  const transferContent = order.transferContent || order.orderCode;

  const handleCopy = async (field, text) => {
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedField(field);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const handleCheckStatus = async () => {
    if (checkingStatus || checkCooldown > 0) return;
    setCheckingStatus(true);
    setCheckCooldown(STATUS_CHECK_COOLDOWN_SECONDS);
    setActionError('');

    try {
      await onOrderUpdated?.();
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSimulateApprove = async () => {
    if (approving || isPaid) return;
    setApproving(true);
    setActionError('');
    setActionMessage('');

    try {
      const res = await shopApi.approveOrderAdmin(order.orderCode, {
        paymentRef: 'SAMPLE_QR_DEMO',
      });
      const updated = res?.data ?? res;
      setActionMessage(
        lang === 'vi'
          ? `Đã xác nhận thanh toán đơn ${order.orderCode} và đẩy lệnh trả vật phẩm vào server game.`
          : `Confirmed payment for ${order.orderCode} and queued in-game fulfillment.`
      );
      onOrderUpdated?.(updated);
    } catch (err) {
      setActionError(err?.response?.data?.message || err?.message || 'ERROR');
    } finally {
      setApproving(false);
    }
  };

  const isCheckDisabled = checkingStatus || checkCooldown > 0;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 transition-opacity duration-150"
      onClick={() => {
        if (!approving) onClose?.();
      }}
    >
      <div
        className="animate-fade-slide-up flex max-h-[92vh] w-full max-w-3xl flex-col border-2 border-border-strong bg-surface font-mono text-xs text-ink-primary"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border-strong bg-subheader px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold uppercase text-accent-emerald">
              [PAYMENT GATEWAY // SAMPLE VIETQR]
            </span>
            <StatusTag
              label={isPaid ? 'PAID // ĐÃ THANH TOÁN' : 'PENDING // CHỜ THANH TOÁN'}
              variant={isPaid ? 'emerald' : 'amber'}
            />
          </div>

          <button
            type="button"
            disabled={approving}
            onClick={onClose}
            className="cursor-pointer border border-border-strong bg-ink-primary px-3 py-1 font-bold text-white transition-colors duration-150 hover:bg-accent-crimson active:translate-y-px disabled:opacity-50"
          >
            [X]
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="border border-accent-amber bg-canvas px-3.5 py-2.5 text-[11px] text-ink-primary">
            <strong className="text-accent-amber">[SAMPLE QR MODE]:</strong>{' '}
            {lang === 'vi'
              ? 'Đây là mã QR mẫu dùng để kiểm thử luồng tạo đơn & đối soát. Sau khi nối PayOS / SePay, hệ thống sẽ tự động kích hoạt gói ngay khi nhận Webhook ngân hàng.'
              : 'Sample QR code for testing order creation & fulfillment. Once PayOS/SePay is linked, packages activate automatically upon bank webhook.'}
          </div>

          <div className="grid gap-5 md:grid-cols-[230px_1fr]">
            {/* Khung mã QR mẫu */}
            <div className="flex flex-col items-center justify-center border-2 border-border-strong bg-white p-4">
              <div className="mb-2 text-[10px] font-bold tracking-wider text-[#141210]">
                VIETQR // DEMO
              </div>
              <svg
                viewBox="0 0 21 21"
                className="h-44 w-44 shape-rendering-crispEdges"
                aria-label="Sample Payment QR"
              >
                <rect width="21" height="21" fill="#FFFFFF" />
                {SAMPLE_QR_MATRIX.map((row, rIdx) =>
                  row.split('').map((cell, cIdx) =>
                    cell === '1' ? (
                      <rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx}
                        y={rIdx}
                        width="1"
                        height="1"
                        fill="#111111"
                      />
                    ) : null
                  )
                )}
              </svg>
              <div className="mt-2 text-center text-[10px] font-bold text-accent-emerald">
                {transferContent}
              </div>
            </div>

            {/* Chi tiết đối soát đơn hàng */}
            <div className="space-y-2.5 border border-border-strong bg-canvas p-4 tabular-nums">
              <div className="border-b border-border-subtle pb-2 font-bold uppercase text-ink-primary">
                [ORDER INVOICE // {order.orderCode}]
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  {lang === 'vi' ? 'Gói vật phẩm:' : 'Package:'}
                </span>
                <strong className="text-right text-ink-primary">
                  {order.packageName} (x{order.quantity || 1})
                </strong>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  {lang === 'vi' ? 'Số tiền thanh toán:' : 'Amount due:'}
                </span>
                <div className="flex items-center gap-2">
                  <strong className="text-sm text-accent-emerald">
                    {formatVnd(order.amountVnd)}
                  </strong>
                  <button
                    type="button"
                    onClick={() => handleCopy('amount', order.amountVnd)}
                    className={`cursor-pointer border px-1.5 py-0.5 text-[10px] font-bold transition-colors duration-150 active:translate-y-px ${
                      copiedField === 'amount'
                        ? 'border-accent-emerald bg-accent-emerald text-[#141210]'
                        : 'border-border-strong bg-surface text-ink-primary hover:border-accent-amber hover:bg-subheader'
                    }`}
                  >
                    {copiedField === 'amount' ? '[COPIED]' : '[COPY]'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  {lang === 'vi' ? 'Nội dung chuyển khoản:' : 'Transfer memo:'}
                </span>
                <div className="flex items-center gap-2">
                  <strong className="border border-accent-amber bg-surface px-2 py-0.5 text-accent-amber">
                    {transferContent}
                  </strong>
                  <button
                    type="button"
                    onClick={() => handleCopy('code', transferContent)}
                    className={`cursor-pointer border px-1.5 py-0.5 text-[10px] font-bold transition-colors duration-150 active:translate-y-px ${
                      copiedField === 'code'
                        ? 'border-accent-emerald bg-accent-emerald text-[#141210]'
                        : 'border-border-strong bg-surface text-ink-primary hover:border-accent-amber hover:bg-subheader'
                    }`}
                  >
                    {copiedField === 'code' ? '[COPIED]' : '[COPY]'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  {lang === 'vi' ? 'Ngân hàng thụ hưởng (Mẫu):' : 'Beneficiary Bank (Sample):'}
                </span>
                <strong className="text-ink-primary">MB BANK // 0000123456789</strong>
              </div>

              {order.createdAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-secondary">
                    {lang === 'vi' ? 'Thời gian tạo đơn:' : 'Created at:'}
                  </span>
                  <span className="text-ink-primary">{formatDateTime(order.createdAt, lang)}</span>
                </div>
              )}

              {order.paidAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-secondary">
                    {lang === 'vi' ? 'Thời gian hoàn tất:' : 'Paid at:'}
                  </span>
                  <span className="text-accent-emerald">
                    {formatDateTime(order.paidAt, lang)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {actionError && (
            <div className="animate-fade-slide-up border border-accent-crimson bg-canvas p-3 text-accent-crimson">
              [ERROR // {actionError}]
            </div>
          )}

          {actionMessage && (
            <div className="animate-fade-slide-up border-2 border-accent-emerald bg-canvas p-3 text-accent-emerald">
              [SUCCESS // {actionMessage}]
            </div>
          )}

          {/* Thanh hành động */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
            <div>
              {isAdmin && !isPaid && (
                <button
                  type="button"
                  disabled={approving}
                  onClick={handleSimulateApprove}
                  className="cursor-pointer border border-border-strong bg-accent-amber px-3.5 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-ink-primary active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {approving
                    ? '[APPROVING...]'
                    : lang === 'vi'
                    ? '[ADMIN // XÁC NHẬN THANH TOÁN MẪU]'
                    : '[ADMIN // APPROVE SAMPLE PAYMENT]'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isCheckDisabled}
                onClick={handleCheckStatus}
                className={`relative cursor-pointer overflow-hidden border px-3.5 py-1.5 font-bold tabular-nums transition-colors duration-150 active:translate-y-px disabled:cursor-not-allowed ${
                  checkCooldown > 0
                    ? 'border-accent-amber/70 bg-canvas text-ink-secondary'
                    : 'border-border-strong bg-canvas text-ink-primary hover:bg-subheader disabled:opacity-50'
                }`}
              >
                {checkCooldown > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: `${(checkCooldown / STATUS_CHECK_COOLDOWN_SECONDS) * 100}%`,
                    }}
                    className="pointer-events-none absolute inset-y-0 left-0 bg-accent-amber/15 transition-[width] duration-1000 linear"
                  />
                )}
                <span className="relative z-10">
                  {checkingStatus
                    ? lang === 'vi'
                      ? '[ĐANG KIỂM TRA...]'
                      : '[CHECKING...]'
                    : checkCooldown > 0
                    ? lang === 'vi'
                      ? `[KIỂM TRA TRẠNG THÁI (${checkCooldown}S)]`
                      : `[CHECK STATUS (${checkCooldown}S)]`
                    : lang === 'vi'
                    ? '[KIỂM TRA TRẠNG THÁI ĐƠN]'
                    : '[CHECK ORDER STATUS]'}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer border border-border-strong bg-ink-primary px-4 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px"
              >
                [{lang === 'vi' ? 'ĐÓNG' : 'CLOSE'}]
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}