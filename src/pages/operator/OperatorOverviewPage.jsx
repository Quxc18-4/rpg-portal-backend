import { useState } from 'react';
import { Link } from 'react-router-dom';
import { operatorApi } from '../../api/services/operator.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../hooks/useAuth';
import { formatDateTime } from '../../utils/date.util';
import DataTable from '../../components/ui/DataTable';
import StatusTag from '../../components/ui/StatusTag';
import OperatorOverviewKpi from './components/OperatorOverviewKpi';
import OperatorAdminPolicyTab from './components/OperatorAdminPolicyTab';

const LOGS_PER_PAGE = 8;

const BILLING_ACTIONS = new Set([
  'GIVE_RPG_ITEM',
  'UNLOCK_SLOT',
  'REFRESH_VIP',
  'BUY_VIP_GOLD',
  'BUY_VIP',
  'PURCHASE_ITEM',
]);

function isSystemOrBillingLog(row) {
  const role = String(row?.actorRole || '').trim().toUpperCase();
  const actor = String(row?.actorUsername || '').trim().toUpperCase();
  const action = String(row?.action || '').trim().toUpperCase();
  return role === 'SYSTEM' || actor === 'SYSTEM' || BILLING_ACTIONS.has(action);
}

export default function OperatorOverviewPage() {
  const { lang } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [logFilter, setLogFilter] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [logPage, setLogPage] = useState(1);

  const {
    data: overview,
    loading: overviewLoading,
    reload: reloadOverview,
  } = useAsyncData(() => operatorApi.getOverview(), []);

  const {
    data: logsData,
    loading: logsLoading,
    error: logsError,
    reload: reloadLogs,
  } = useAsyncData(() => {
    if (typeof operatorApi.getAuditLogs === 'function') {
      return operatorApi.getAuditLogs({ limit: 80 });
    }
    if (typeof operatorApi.getLogs === 'function') {
      return operatorApi.getLogs({ limit: 80 });
    }
    return Promise.resolve([]);
  }, []);

  const allAuditLogs = Array.isArray(logsData)
    ? logsData
    : Array.isArray(logsData?.items)
    ? logsData.items
    : Array.isArray(logsData?.data)
    ? logsData.data
    : [];

  const systemLogsCount = allAuditLogs.filter(isSystemOrBillingLog).length;
  const staffLogsCount = allAuditLogs.length - systemLogsCount;

  const normalizedSearch = logSearch.trim().toLowerCase();
  const filteredLogs = allAuditLogs.filter((row) => {
    if (logFilter === 'STAFF' && isSystemOrBillingLog(row)) return false;
    if (logFilter === 'SYSTEM' && !isSystemOrBillingLog(row)) return false;

    if (normalizedSearch) {
      const haystack = [
        row.actorUsername,
        row.targetUsername,
        row.action,
        row.reason,
        row.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedSearch)) return false;
    }

    return true;
  });

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PER_PAGE));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const visibleLogs = filteredLogs.slice(
    (safeLogPage - 1) * LOGS_PER_PAGE,
    safeLogPage * LOGS_PER_PAGE
  );

  const logColumns = [
    {
      key: 'actor',
      header: lang === 'vi' ? 'NHÂN SỰ // THỜI GIAN' : 'OPERATOR // TIME',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-bold text-ink-primary">
            {row.actorUsername || 'SYSTEM'}{' '}
            <span className="text-[10px] text-ink-secondary">[{row.actorRole || 'STAFF'}]</span>
          </div>
          <div className="text-[10px] text-ink-secondary">
            {formatDateTime(row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: lang === 'vi' ? 'LỆNH // MỤC TIÊU' : 'COMMAND // TARGET',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <StatusTag label={row.action || 'AUDIT'} variant="amber" />
            <StatusTag
              label={row.status || 'PENDING'}
              variant={
                row.status === 'EXECUTED'
                  ? 'emerald'
                  : row.status === 'FAILED'
                  ? 'crimson'
                  : 'neutral'
              }
            />
          </div>
          {row.targetUsername && (
            <div className="text-[11px] text-ink-primary">
              Target:{' '}
              <Link
                to={`/operator/inspect?username=${encodeURIComponent(row.targetUsername)}`}
                className="font-bold text-accent-emerald underline"
              >
                {row.targetUsername}
              </Link>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'reason',
      header: lang === 'vi' ? 'LÝ DO // THAM SỐ' : 'REASON // PAYLOAD',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="text-ink-primary">{row.reason || '—'}</div>
          {row.payload && Object.keys(row.payload).length > 0 && (
            <div className="break-all text-[10px] text-ink-secondary">
              {JSON.stringify(row.payload)}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Command Center Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-crimson">
            [OPERATOR OVERVIEW // COMMAND &amp; AUDIT CENTER]
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-ink-secondary">
            <span>{lang === 'vi' ? 'NHÂN SỰ:' : 'OPERATOR:'}</span>
            <strong className="text-ink-primary">{user?.username}</strong>
            <StatusTag label={user?.role || 'MODERATOR'} variant="crimson" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/operator/economy"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{lang === 'vi' ? 'KINH TẾ & RMT >' : 'ECONOMY & RMT >'}]
          </Link>
          <Link
            to="/operator/inspect"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{lang === 'vi' ? 'SOI 360° & LỆNH >' : 'INSPECT 360° >'}]
          </Link>
          {isAdmin && (
            <Link
              to="/operator/shop-orders"
              className="border border-border-strong bg-accent-amber px-3 py-1.5 font-bold text-white hover:bg-ink-primary"
            >
              [{lang === 'vi' ? 'DOANH THU & DUYỆT ĐƠN >' : 'SHOP REVENUE & ORDERS >'}]
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              reloadOverview();
              reloadLogs();
            }}
            className="border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white hover:bg-accent-emerald"
          >
            [{lang === 'vi' ? 'ĐỒNG BỘ' : 'SYNC'}]
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <OperatorOverviewKpi overview={overview} loading={overviewLoading} lang={lang} />

      {/* Main 12-Col Grid: Audit Logs (7 cột) + Admin Policy & Staff (5 cột) */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
            <span className="font-bold uppercase text-ink-primary">
              [SYSTEM AUDIT LOGS // {lang === 'vi' ? 'NHẬT KÝ THAO TÁC' : 'ACTION LEDGER'}]
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={logSearch}
                onChange={(e) => {
                  setLogSearch(e.target.value);
                  setLogPage(1);
                }}
                placeholder={lang === 'vi' ? 'Lọc nhanh...' : 'Quick filter...'}
                className="w-32 border border-border-strong bg-canvas px-2 py-1 text-[11px]"
              />
              <select
                value={logFilter}
                onChange={(e) => {
                  setLogFilter(e.target.value);
                  setLogPage(1);
                }}
                className="border border-border-strong bg-canvas px-2 py-1 text-[11px] font-semibold"
              >
                <option value="ALL">ALL ({allAuditLogs.length})</option>
                <option value="STAFF">STAFF ({staffLogsCount})</option>
                <option value="SYSTEM">SYSTEM / BILLING ({systemLogsCount})</option>
              </select>
              <button
                type="button"
                onClick={() => reloadLogs()}
                className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-semibold hover:bg-subheader"
              >
                [REFRESH]
              </button>
            </div>
          </div>

          {logsError && (
            <div className="border border-accent-crimson bg-surface p-3 font-mono text-xs font-bold text-accent-crimson">
              [FETCH LOGS ERROR // {logsError?.message || 'REQUEST_FAILED'}]
            </div>
          )}

          <DataTable
            columns={logColumns}
            rows={visibleLogs}
            rowKey={(row, idx) => row._id || idx}
            loading={logsLoading}
          />

          <div className="flex items-center justify-between border border-border-strong bg-surface px-4 py-2 font-mono text-xs tabular-nums">
            <span className="text-ink-secondary">
              {lang === 'vi' ? 'TỔNG LOG' : 'TOTAL'}:{' '}
              <strong className="text-ink-primary">{filteredLogs.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeLogPage <= 1}
                onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
              >
                {'< TRƯỚC'}
              </button>
              <span className="font-bold text-ink-primary">
                {safeLogPage} / {totalLogPages}
              </span>
              <button
                type="button"
                disabled={safeLogPage >= totalLogPages}
                onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
              >
                {'SAU >'}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          {isAdmin ? (
            <OperatorAdminPolicyTab lang={lang} />
          ) : (
            <div className="border border-border-strong bg-surface p-4 font-mono text-xs text-ink-secondary">
              [MODERATOR ACCESS]:{' '}
              {lang === 'vi'
                ? 'Bạn đang đăng nhập với quyền MODERATOR. Khu vực phân quyền & giới hạn lệnh chỉ hiển thị với ADMIN.'
                : 'Logged in as MODERATOR. Role assignment and policy limits are restricted to ADMIN.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}