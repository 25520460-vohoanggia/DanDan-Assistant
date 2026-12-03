import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  Search,
  ShieldAlert,
  Loader2,
  Bot
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { WEEKLY_BUDGET_VND, formatVnd } from '../utils/labels';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import SegmentBarMeter from './SegmentBarMeter';
import ScamShieldPanel from './ScamShieldPanel';
import {
  AnimatedNumber,
  EmptyStateCard,
  SlidingPill,
  SpotlightCard,
  SpringButton,
  StaggerGrid,
  StaggerItem,
  SPRINGS
} from './MotionPrimitives';
import { motion } from 'framer-motion';

const PLATFORM_LABELS = {
  momo: 'MoMo',
  zalopay: 'ZaloPay',
  shopeepay: 'ShopeePay',
  vcb: 'Vietcombank',
  tcb: 'Techcombank',
  mb: 'MB Bank',
  tpbank: 'TPBank',
  cash: 'Tiền mặt',
  other: 'Khác'
};

const CATEGORIES = [
  'Ăn uống',
  'Mua sắm',
  'Di chuyển',
  'Hóa đơn',
  'Học tập',
  'Lương/Thu nhập',
  'Giải trí',
  'Sức khỏe',
  'Khác'
];

const SAMPLE_NOTIFS = [
  { label: 'MoMo: Cà phê 45k', text: 'MoMo: Bạn đã thanh toán thành công 45.000đ cho Highlands Coffee.' },
  { label: 'VCB: Phụ cấp +3.500k', text: 'SD TK 0123... +3,500,000 VND. ND: Nhan phu cap thuc tap T11' },
  { label: 'MB Bank: Cơm trưa -65k', text: 'Bien dong so du TK 098... -65,000VND. ND: Com van phong' }
];

export default function FinanceView({ initialSubTab = 'cashflow', initialShieldText = '' }) {
  const workspace = useWorkspace();
  const summary = workspace?.financeSummary;
  const transactions = workspace?.transactions ?? [];
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();

  const [subTab, setSubTab] = useState(initialSubTab === 'shield' ? 'shield' : 'cashflow');

  useEffect(() => {
    if (initialSubTab === 'shield' || initialSubTab === 'cashflow') {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('Ăn uống');
  const [platform, setPlatform] = useState('momo');
  const [title, setTitle] = useState('');

  const [notifText, setNotifText] = useState('');
  const [parsingNotif, setParsingNotif] = useState(false);
  const [parseError, setParseError] = useState('');

  const [searchText, setSearchText] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');

  function handleAddManual(e) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      playSound('warning');
      showError('Số tiền phải lớn hơn 0.');
      return;
    }

    const description = title.trim() || `${category} (${PLATFORM_LABELS[platform] || platform})`;
    setAmount('');
    setTitle('');
    playSound('success');
    showSuccess('Đã ghi giao dịch.');
    workspace?.createTransaction({
      amount: numeric,
      type,
      category,
      platform,
      description
    });
  }

  async function submitNotifParse() {
    if (parsingNotif || !notifText.trim()) return;
    setParseError('');
    setParsingNotif(true);
    try {
      const res = await workspace.parseAndSaveFinanceNotification({
        text: notifText.trim(),
        autoSave: true
      });
      setNotifText('');
      playSound(res?.savedItem?.isFlagged ? 'warning' : 'success');
      showSuccess(`Đã lưu: ${res.parsed?.description || res.parsed?.title || 'Giao dịch'} (${formatVnd(res.parsed?.amount)})`);
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Không thể phân tích thông báo.';
      setParseError(msg);
      showError(msg);
    } finally {
      setParsingNotif(false);
    }
  }

  async function handleParseNotif(e) {
    e.preventDefault();
    await submitNotifParse();
  }

  function handleDelete(tx) {
    playSound('delete');
    showSuccess('Đã xóa giao dịch.');
    workspace?.deleteTransaction(tx);
  }

  const filteredTx = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (platformFilter !== 'all' && tx.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        String(tx.description || tx.title || '').toLowerCase().includes(q) ||
        String(tx.category || '').toLowerCase().includes(q) ||
        String(tx.platform || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, searchText, platformFilter]);

  const categoryBreakdown = useMemo(() => {
    const map = {};
    transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        const key = t.category || 'Khác';
        map[key] = (map[key] || 0) + Number(t.amount || 0);
      });
    const rows = Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
    const maxVal = rows[0]?.value || 1;
    return rows.map((r) => ({ ...r, pct: Math.round((r.value / maxVal) * 100) }));
  }, [transactions]);

  const totalIncome = Number(summary?.totalIncome || 0);
  const totalExpense = Number(summary?.totalExpense || 0);
  const netBalance = summary?.netBalance ?? summary?.netSavings ?? totalIncome - totalExpense;
  const budgetLimit = Number(summary?.weeklyBudgetVnd || WEEKLY_BUDGET_VND);
  const weeklySpent = Number(summary?.weeklyExpense ?? totalExpense);
  const budgetPct = Math.min(100, Math.round((weeklySpent / budgetLimit) * 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header">
        <h1 className="page-title">Tài chính</h1>

        <div className="segmented" role="tablist" aria-label="Tài chính và bảo vệ ví">
          <button
            type="button"
            role="tab"
            data-testid="finance-tab-cashflow"
            aria-selected={subTab === 'cashflow'}
            data-sound="none"
            className={`segmented-btn ${subTab === 'cashflow' ? 'active' : ''}`}
            onClick={() => {
              if (subTab !== 'cashflow') playSound('nav');
              setSubTab('cashflow');
            }}
          >
            {subTab === 'cashflow' && <SlidingPill layoutId="finance-tab-pill" className="segmented-active-pill" />}
            <Wallet size={15} />
            <span>Dòng tiền &amp; Ngân sách</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="finance-tab-shield"
            aria-selected={subTab === 'shield'}
            data-sound="none"
            className={`segmented-btn ${subTab === 'shield' ? 'active' : ''}`}
            onClick={() => {
              if (subTab !== 'shield') playSound('nav');
              setSubTab('shield');
            }}
          >
            {subTab === 'shield' && <SlidingPill layoutId="finance-tab-pill" className="segmented-active-pill" />}
            <ShieldAlert size={15} />
            <span>Khiên chống lừa đảo</span>
          </button>
        </div>
      </header>

      {subTab === 'shield' ? (
        <ScamShieldPanel initialText={initialShieldText} />
      ) : (
        <>

      <StaggerGrid as="section" className="grid-3">
        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="kpi-label">Thu nhập</span>
              <TrendingUp size={16} style={{ color: 'var(--success-fill)' }} />
            </div>
            <AnimatedNumber className="kpi-value" style={{ color: 'var(--success)' }} value={totalIncome} formatter={formatVnd} />
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="kpi-label">Chi tiêu</span>
              <TrendingDown size={16} style={{ color: 'var(--danger-strong)' }} />
            </div>
            <AnimatedNumber className="kpi-value" style={{ color: 'var(--danger)' }} value={totalExpense} formatter={formatVnd} />
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="kpi-label">Số dư ròng</span>
              <Wallet size={16} style={{ color: 'var(--primary-ink)' }} />
            </div>
            <AnimatedNumber className="kpi-value" data-testid="finance-net-balance" value={netBalance} formatter={formatVnd} />
          </SpotlightCard>
        </StaggerItem>
      </StaggerGrid>

      <section className="grid-2">
        <SpotlightCard style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>
            <span>Ngân sách tuần</span>
            <span className="mono muted" style={{ fontSize: 13 }}>{formatVnd(budgetLimit)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <AnimatedNumber className="kpi-value" value={budgetPct} formatter={(v) => `${Math.round(v)}%`} />
            <strong className="mono" data-testid="finance-weekly-budget">
              {formatVnd(weeklySpent)} ({budgetPct}%)
            </strong>
          </div>
          <SegmentBarMeter percent={budgetPct} label="Ngân sách tuần" />
        </SpotlightCard>

        <SpotlightCard style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>Theo nhóm chi</div>
          {categoryBreakdown.length === 0 ? (
            <EmptyStateCard icon={Wallet} title="Chưa có dữ liệu chi tiêu." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {categoryBreakdown.map((row, idx) => (
                <div key={row.name} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>{row.name}</span>
                    <span className="mono">{formatVnd(row.value)}</span>
                  </div>
                  <div style={{ width: '100%', height: 7, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }} role="img" aria-label={`${row.name} ${row.pct}%`}>
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: row.pct / 100 }}
                      transition={{ ...SPRINGS.fluid, delay: idx * 0.05 }}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 999,
                        background: 'var(--meter-fill)',
                        transformOrigin: 'left center'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SpotlightCard>
      </section>

      <section className="grid-2">
        <form onSubmit={handleParseNotif} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Bot size={17} /> Quét SMS ngân hàng / ví
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SAMPLE_NOTIFS.map((s, idx) => (
              <button
                key={idx}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setNotifText(s.text)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <textarea
            className="textarea"
            aria-label="Nội dung tin nhắn ngân hàng hoặc ví điện tử"
            value={notifText}
            onChange={(e) => setNotifText(e.target.value)}
            placeholder="Dán tin nhắn biến động số dư hoặc thông báo MoMo..."
          />
          {parseError && (
            <div className="alert alert-danger" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', fontSize: 12.5 }}>
              <span>{parseError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={submitNotifParse} disabled={parsingNotif}>
                Thử lại
              </button>
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={parsingNotif || !notifText.trim()}>
            {parsingNotif ? <Loader2 size={16} className="spin" /> : null}
            Phân tích & Ghi
          </button>
        </form>

        <form onSubmit={handleAddManual} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>Ghi giao dịch</div>
          <div className="grid-2" style={{ gap: 10 }}>
            <label className="field">
              <span className="field-label">Loại</span>
              <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="expense">Chi (-)</option>
                <option value="income">Thu (+)</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Số tiền</span>
              <input
                type="number"
                min="1"
                required
                className="input mono"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="55000"
              />
            </label>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <label className="field">
              <span className="field-label">Nhóm</span>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Nguồn</span>
              <select className="select" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                {Object.entries(PLATFORM_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span className="field-label">Mô tả</span>
            <input
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Cơm trưa"
            />
          </label>
          <button type="submit" className="btn btn-ghost">
            <Plus size={15} /> Lưu giao dịch
          </button>
        </form>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Giao dịch ({filteredTx.length})</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', minWidth: 185 }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--muted)' }} />
              <input
                type="search"
                className="input"
                aria-label="Tìm kiếm giao dịch"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm..."
                style={{ paddingLeft: 34 }}
              />
            </div>
            <select
              className="select"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              style={{ width: 'auto', minWidth: 140 }}
              aria-label="Lọc theo ví"
            >
              <option value="all">Tất cả nguồn</option>
              {Object.entries(PLATFORM_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <EmptyStateCard
            icon={Wallet}
            title="Không có giao dịch khớp bộ lọc."
            actionLabel={searchText || platformFilter !== 'all' ? 'Xóa bộ lọc' : undefined}
            onAction={
              searchText || platformFilter !== 'all'
                ? () => {
                    setSearchText('');
                    setPlatformFilter('all');
                  }
                : undefined
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mô tả</th>
                  <th>Nhóm</th>
                  <th>Nguồn</th>
                  <th>Số tiền</th>
                  <th style={{ width: 64 }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredTx.map((tx) => (
                  <motion.tr
                    key={tx._clientKey || tx.id}
                    initial={{ opacity: 0.94, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRINGS.snappy }}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{tx.description || tx.title || tx.category}</div>
                      {(tx.isFlagged || tx.note) && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 4 }} className="pill pill-invoice">
                          <ShieldAlert size={12} />
                          {tx.note || 'Cần kiểm tra'}
                        </div>
                      )}
                    </td>
                    <td>{tx.category}</td>
                    <td>
                      <span className="pill pill-neutral">{PLATFORM_LABELS[tx.platform] || tx.platform}</span>
                    </td>
                    <td
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)'
                      }}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatVnd(tx.amount)}
                    </td>
                    <td>
                      <SpringButton
                        className="btn btn-danger btn-sm"
                        data-sound="none"
                        onClick={() => handleDelete(tx)}
                        aria-label={`Xóa ${tx.description || tx.title || tx.category}`}
                        style={{ minWidth: 44, padding: 0 }}
                      >
                        <Trash2 size={14} />
                      </SpringButton>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
}
