import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { operatorApi } from '../../api/services/operator.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import OperatorOverviewKpi from './components/OperatorOverviewKpi';
import OperatorTransactionsTab from './components/OperatorTransactionsTab';
import OperatorItemScanTab from './components/OperatorItemScanTab';
import OperatorMarketLicensesTab from './components/OperatorMarketLicensesTab';

export default function EconomyAuditPage() {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [subTab, setSubTab] = useState('TRANSACTIONS');

  const { data: overview, loading: overviewLoading } = useAsyncData(
    () => operatorApi.getOverview(),
    []
  );

  const handleJumpInspect = (username) => {
    navigate(`/operator/inspect?username=${encodeURIComponent(username)}`);
  };

  const tabs = [
    {
      id: 'TRANSACTIONS',
      label: lang === 'vi' ? 'SOÁT XÉT GIAO DỊCH & RMT' : 'TRANSACTION & RMT AUDIT',
    },
    {
      id: 'ITEM_SCAN',
      label: lang === 'vi' ? 'QUÉT VẬT PHẨM TOÀN SERVER' : 'GLOBAL ITEM SCANNER',
    },
    {
      id: 'MARKET_LICENSES',
      label: lang === 'vi' ? 'CHỢ ĐẤU GIÁ & CÁ CƯỢC GIẤY PHÉP' : 'AUCTIONS & LICENSE BETTING',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-crimson">
            [OPERATOR ECONOMY // SERVER WEALTH &amp; AML LEDGER]
          </div>
          <div className="mt-1 font-mono text-xs text-ink-secondary">
            {lang === 'vi'
              ? 'Giám sát lưu thông tiền tệ, truy vết giao dịch bất thường và sổ cái cá cược giấy phép.'
              : 'Monitor currency supply, audit suspicious trades and inspect license betting pools.'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/operator"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{'< OVERVIEW'}]
          </Link>
          <Link
            to="/operator/inspect"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{'SOI 360° >'}]
          </Link>
        </div>
      </div>

      <OperatorOverviewKpi overview={overview} loading={overviewLoading} lang={lang} />

      <div className="flex flex-wrap items-center gap-1.5 border border-border-strong bg-subheader p-2 font-mono text-xs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`border border-border-strong px-3 py-1.5 font-bold ${
              subTab === tab.id
                ? 'bg-ink-primary text-white'
                : 'bg-surface text-ink-primary hover:bg-canvas'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'TRANSACTIONS' && (
        <OperatorTransactionsTab onInspectTarget={handleJumpInspect} lang={lang} />
      )}

      {subTab === 'ITEM_SCAN' && (
        <OperatorItemScanTab onInspectTarget={handleJumpInspect} lang={lang} />
      )}

      {subTab === 'MARKET_LICENSES' && (
        <OperatorMarketLicensesTab onInspectTarget={handleJumpInspect} lang={lang} />
      )}
    </div>
  );
}