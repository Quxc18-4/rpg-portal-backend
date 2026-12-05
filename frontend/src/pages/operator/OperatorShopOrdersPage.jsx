import { useState } from 'react';
import { Link } from 'react-router-dom';
import { shopApi } from '../../api/services/shop.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import DataTable from '../../components/ui/DataTable';
import StatusTag from '../../components/ui/StatusTag';
import SamplePaymentQrModal from '../shop/components/SamplePaymentQrModal';

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} VNĐ`;
}

export default function OperatorShopOrdersPage() {
  const { user } = useAuth();
  const { lang } = useLanguage();

  const [statusFilter, setStatusFilter] = useState('PENDING'); // 'PENDING' | 'PAID' | ''
  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [approvingCode, setApprovingCode] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }
  const [inspectOrder, setInspectOrder] = useState(null);

  const {
    data: revenueData,
    loading: revenueLoading,
    reload: reloadRevenue,
  } = useAsyncData(() => shopApi.getRevenueStatsAdmin(), []);

  const {
    data: ordersData,
    loading: ordersLoading,
    reload: reloadOrders,
  } = useAsyncData(
    () =>
      shopApi.getAllOrdersAdmin({
        status: statusFilter || undefined,
        q: submittedQuery || undefined,
        limit: 150,
      }),
    [statusFilter, submittedQuery]
  );

  const summary = revenueData?.summary || {
    totalRevenueVnd: 0,
    totalPaidOrders: 0,
    todayRevenueVnd: 0,
    todayOrdersCount: 0,
    weekRevenueVnd: 0,
    weekOrdersCount: 0,
    last7DaysRevenueVnd: 0,
    monthRevenueVnd: 0,
    monthOrdersCount: 0,
    pendingOrdersCount: 0,
    pendingAmountVnd: 0,
  };

  const byPackage = Array.isArray(revenueData?.byPackage) ? revenueData.byPackage : [];
  const dailyLast14Days = Array.isArray(revenueData?.dailyLast14Days)
    ? revenueData.dailyLast14Days
    : [];
  const orders = Array.isArray(ordersData) ? ordersData : [];

  const handleSyncAll = () => {
    reloadRevenue();
    reloadOrders();
  };

  const handleQuickApprove = async (order) => {
    if (!order || approvingCode) return;
    const confirmed = window.confirm(
      lang === 'vi'
        ? `Xác nhận duyệt thanh toán đơn ${order.orderCode} (${formatVnd(
            order.amountVnd
          )}) cho người chơi ${order.username}?`
        : `Approve order ${order.orderCode} (${formatVnd(order.amountVnd)}) for ${order.username}?`
    );
    if (!confirmed) return;

    setApprovingCode(order.orderCode);
    setFeedback(null);

    try {
      await shopApi.approveOrderAdmin(order.orderCode, {
        paymentRef: `ADMIN_OPERATOR_${user?.username || 'ADMIN'}`,
      });
      setFeedback({
        type: 'success',
        text:
          lang === 'vi'
            ? `Đã duyệt đơn ${order.orderCode} (${order.username}) và đẩy lệnh giao vật phẩm/VIP vào hàng đợi server.`
            : `Approved order ${order.orderCode} (${order.username}) and queued in-game delivery.`,
      });
      await Promise.all([reloadRevenue(), reloadOrders()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'APPROVE_FAILED',
      });
    } finally {
      setApprovingCode('');
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSubmittedQuery(searchInput.trim());
  };

  const orderColumns = [
    {
      key: 'orderCode',
      header: lang === 'vi' ? 'MÃ ĐƠN // THỜI GIAN TẠO' : 'ORDER CODE // CREATED',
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
      key: 'player',
      header: lang === 'vi' ? 'NGƯỜI CHƠI' : 'PLAYER',
      render: (row) => (
        <div className="font-mono text-xs">
          <Link
            to={`/operator/inspect?username=${encodeURIComponent(row.username)}`}
            className="font-bold text-accent-emerald underline"
          >
            {row.username}
          </Link>
          <div className="text-[10px] text-ink-secondary">{row.uuid}</div>
        </div>
      ),
    },
    {
      key: 'packageName',
      header: lang === 'vi' ? 'GÓI DỊCH VỤ // SL' : 'PACKAGE // QTY',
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
      header: lang === 'vi' ? 'GIÁ TRỊ' : 'AMOUNT',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">
          {formatVnd(row.amountVnd)}
        </span>
      ),
    },
    {
      key: 'status',
      align: 'right',
      header: lang === 'vi' ? 'TRẠNG THÁI // ĐỐI SOÁT' : 'STATUS // AUDIT',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        return (
          <div className="flex flex-col items-end gap-1 font-mono text-xs tabular-nums">
            <StatusTag
              label={isPaid ? `PAID // ${row.approvedBy || 'SYSTEM'}` : 'PENDING'}
              variant={isPaid ? 'emerald' : 'amber'}
            />
            {isPaid && row.paidAt && (
              <span className="text-[10px] text-ink-secondary">
                {formatDateTime(row.paidAt, lang)}
              </span>
            )}
            {row.paymentRef && (
              <span className="text-[10px] text-ink-secondary">Ref: {row.paymentRef}</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      align: 'right',
      header: lang === 'vi' ? 'THAO TÁC' : 'ACTIONS',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        const isBusy = approvingCode === row.orderCode;

        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setInspectOrder(row)}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold text-ink-primary hover:bg-subheader"
            >
              {lang === 'vi' ? '[CHI TIẾT]' : '[DETAIL]'}
            </button>

            {!isPaid && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleQuickApprove(row)}
                className="border border-border-strong bg-accent-emerald px-2.5 py-1 font-bold text-white hover:bg-ink-primary disabled:opacity-50"
              >
                {isBusy
                  ? '[...]'
                  : lang === 'vi'
                  ? '[DUYỆT ĐƠN]'
                  : '[APPROVE]'}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-accent-crimson">
            <span>[OPERATOR // WEBSHOP REVENUE &amp; ORDER APPROVAL]</span>
            <StatusTag label="ADMIN ONLY" variant="crimson" />
          </div>
          <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
            {lang === 'vi'
              ? 'ĐỐI SOÁT DOANH THU & DUYỆT ĐƠN WEBSHOP'
              : 'WEBSHOP REVENUE LEDGER & MANUAL APPROVAL'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/operator"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            &lt; {lang === 'vi' ? 'TỔNG QUAN OPERATOR' : 'OPERATOR OVERVIEW'}
          </Link>
          <button
            type="button"
            onClick={handleSyncAll}
            className="border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white hover:bg-accent-emerald"
          >
            [{lang === 'vi' ? 'ĐỒNG BỘ' : 'SYNC'}]
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`border-2 px-4 py-3 font-mono text-xs ${
            feedback.type === 'error'
              ? 'border-accent-crimson bg-surface text-accent-crimson'
              : 'border-accent-emerald bg-surface text-accent-emerald'
          }`}
        >
          [{feedback.type === 'error' ? 'ERROR' : 'APPROVED'} // {feedback.text}]
        </div>
      )}

      {/* 4 Thẻ KPI Doanh thu */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 font-mono tabular-nums">
        <div className="border border-border-strong bg-surface p-4">
          <div className="text-[10px] font-bold uppercase text-ink-secondary">
            [01 // {lang === 'vi' ? 'DOANH THU HÔM NAY' : 'TODAY REVENUE'}]
          </div>
          <div className="mt-1.5 text-lg font-bold text-accent-emerald">
            {revenueLoading ? '...' : formatVnd(summary.todayRevenueVnd)}
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {summary.todayOrdersCount} {lang === 'vi' ? 'đơn hoàn tất hôm nay' : 'paid orders today'}
          </div>
        </div>

        <div className="border border-border-strong bg-surface p-4">
          <div className="text-[10px] font-bold uppercase text-ink-secondary">
            [02 // {lang === 'vi' ? 'DOANH THU TUẦN NÀY' : 'THIS WEEK REVENUE'}]
          </div>
          <div className="mt-1.5 text-lg font-bold text-ink-primary">
            {revenueLoading ? '...' : formatVnd(summary.weekRevenueVnd)}
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {summary.weekOrdersCount} {lang === 'vi' ? 'đơn' : 'orders'} •{' '}
            {lang === 'vi' ? '7 ngày qua:' : '7d:'} {formatVnd(summary.last7DaysRevenueVnd)}
          </div>
        </div>

        <div className="border border-border-strong bg-surface p-4">
          <div className="text-[10px] font-bold uppercase text-ink-secondary">
            [03 // {lang === 'vi' ? 'DOANH THU THÁNG NÀY' : 'THIS MONTH REVENUE'}]
          </div>
          <div className="mt-1.5 text-lg font-bold text-ink-primary">
            {revenueLoading ? '...' : formatVnd(summary.monthRevenueVnd)}
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {summary.monthOrdersCount}{' '}
            {lang === 'vi' ? 'đơn hoàn tất trong tháng' : 'paid orders this month'}
          </div>
        </div>

        <div className="border-2 border-accent-amber bg-surface p-4">
          <div className="text-[10px] font-bold uppercase text-accent-amber">
            [04 // {lang === 'vi' ? 'TỔNG THU TOÀN THỜI GIAN' : 'ALL-TIME REVENUE'}]
          </div>
          <div className="mt-1.5 text-lg font-bold text-accent-emerald">
            {revenueLoading ? '...' : formatVnd(summary.totalRevenueVnd)}
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {summary.totalPaidOrders} PAID •{' '}
            <span className="font-bold text-accent-amber">
              {summary.pendingOrdersCount} PENDING ({formatVnd(summary.pendingAmountVnd)})
            </span>
          </div>
        </div>
      </div>

      {/* Bảng phân tích theo Gói & theo 14 Ngày gần nhất */}
      <div className="grid gap-4 lg:grid-cols-12 font-mono text-xs tabular-nums">
        {/* Cơ cấu doanh thu theo từng gói */}
        <div className="border border-border-strong bg-surface lg:col-span-6">
          <div className="border-b border-border-strong bg-subheader px-4 py-2.5 font-bold uppercase text-ink-primary">
            [REVENUE BY PACKAGE // {lang === 'vi' ? 'DOANH THU THEO GÓI' : 'PACKAGE BREAKDOWN'}]
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-strong bg-canvas text-[10px] uppercase text-ink-secondary">
                  <th className="px-4 py-2">{lang === 'vi' ? 'GÓI DỊCH VỤ' : 'PACKAGE'}</th>
                  <th className="px-4 py-2 text-right">{lang === 'vi' ? 'ĐƠN / SL' : 'ORDERS'}</th>
                  <th className="px-4 py-2 text-right">{lang === 'vi' ? 'DOANH THU' : 'REVENUE'}</th>
                  <th className="px-4 py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {byPackage.map((pkg) => {
                  const sharePct =
                    summary.totalRevenueVnd > 0
                      ? ((pkg.revenueVnd / summary.totalRevenueVnd) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <tr
                      key={pkg.packageId}
                      className="border-b border-border-subtle last:border-b-0 hover:bg-canvas"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-sans text-xs font-bold text-ink-primary">
                          {pkg.packageName}
                        </div>
                        <div className="text-[10px] text-ink-secondary">{pkg.packageId}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-secondary">
                        {pkg.ordersCount} đơn / {pkg.totalQuantity}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-accent-emerald">
                        {formatVnd(pkg.revenueVnd)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-secondary">{sharePct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Doanh thu 14 ngày gần nhất */}
        <div className="border border-border-strong bg-surface lg:col-span-6">
          <div className="border-b border-border-strong bg-subheader px-4 py-2.5 font-bold uppercase text-ink-primary">
            [DAILY LEDGER // {lang === 'vi' ? 'DOANH THU 14 NGÀY GẦN NHẤT' : 'LAST 14 DAYS'}]
          </div>
          <div className="max-h-[260px] overflow-y-auto">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 border-b border-border-strong bg-canvas text-[10px] uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-2">{lang === 'vi' ? 'NGÀY (UTC+7)' : 'DATE (UTC+7)'}</th>
                  <th className="px-4 py-2 text-right">{lang === 'vi' ? 'SỐ ĐƠN' : 'ORDERS'}</th>
                  <th className="px-4 py-2 text-right">{lang === 'vi' ? 'DOANH THU' : 'REVENUE'}</th>
                </tr>
              </thead>
              <tbody>
                {dailyLast14Days.map((day) => (
                  <tr
                    key={day.date}
                    className="border-b border-border-subtle last:border-b-0 hover:bg-canvas"
                  >
                    <td className="px-4 py-2 font-semibold text-ink-primary">{day.date}</td>
                    <td className="px-4 py-2 text-right text-ink-secondary">
                      {day.ordersCount}
                    </td>
                    <td
                      className={`px-4 py-2 text-right font-bold ${
                        day.revenueVnd > 0 ? 'text-accent-emerald' : 'text-ink-secondary'
                      }`}
                    >
                      {formatVnd(day.revenueVnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bảng Danh sách & Duyệt Đơn Hàng */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-2 font-bold uppercase text-ink-primary">
              [ORDER APPROVAL QUEUE // {orders.length}]
            </span>
            {[
              {
                key: 'PENDING',
                label: `${lang === 'vi' ? 'CHỜ DUYỆT' : 'PENDING'} (${summary.pendingOrdersCount})`,
              },
              { key: 'PAID', label: lang === 'vi' ? 'ĐÃ THANH TOÁN' : 'PAID' },
              { key: '', label: lang === 'vi' ? 'TẤT CẢ' : 'ALL' },
            ].map((tab) => (
              <button
                key={tab.key || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`border border-border-strong px-2.5 py-1 text-[11px] font-bold ${
                  statusFilter === tab.key
                    ? 'bg-ink-primary text-white'
                    : 'bg-surface text-ink-primary hover:bg-canvas'
                }`}
              >
                [{tab.label}]
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                lang === 'vi' ? 'Mã đơn RPG... hoặc tên player' : 'Order code or username...'
              }
              className="w-48 border border-border-strong bg-surface px-2.5 py-1 text-[11px]"
            />
            <button
              type="submit"
              className="border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-bold hover:bg-canvas"
            >
              [TÌM]
            </button>
            {submittedQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSubmittedQuery('');
                }}
                className="border border-border-strong bg-surface px-2 py-1 text-[11px] font-bold text-accent-crimson"
              >
                [X]
              </button>
            )}
          </form>
        </div>

        <DataTable
          columns={orderColumns}
          rows={orders}
          rowKey={(row, idx) => row.orderCode || idx}
          loading={ordersLoading}
        />
      </div>

      {/* Modal xem chi tiết / duyệt kèm QR */}
      {inspectOrder && (
        <SamplePaymentQrModal
          key={inspectOrder.orderCode}
          order={inspectOrder}
          isAdmin
          onClose={() => setInspectOrder(null)}
          onOrderUpdated={async (updated) => {
            await Promise.all([reloadRevenue(), reloadOrders()]);
            if (updated && inspectOrder?.orderCode === updated.orderCode) {
              setInspectOrder(updated);
            }
          }}
          lang={lang}
        />
      )}
    </div>
  );
}