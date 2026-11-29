import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  Sparkles,
  Search,
  Filter,
  CreditCard,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { api } from '../api';

const PLATFORM_META = {
  momo: { name: 'MoMo', icon: '👛', color: '#db2777' },
  zalopay: { name: 'ZaloPay', icon: '⚡', color: '#0284c7' },
  shopeepay: { name: 'ShopeePay', icon: '🛍️', color: '#ea580c' },
  vcb: { name: 'Vietcombank', icon: '🏦', color: '#059669' },
  tcb: { name: 'Techcombank', icon: '🔴', color: '#dc2626' },
  mb: { name: 'MB Bank', icon: '🎖️', color: '#2563eb' },
  tpbank: { name: 'TPBank', icon: '🟣', color: '#7c3aed' },
  cash: { name: 'Tiền mặt', icon: '💵', color: '#16a34a' },
  other: { name: 'Khác', icon: '💳', color: '#64748b' }
};

const CATEGORIES = [
  'Ăn uống',
  'Mua sắm',
  'Di chuyển',
  'Hóa đơn',
  'Lương/Thu nhập',
  'Giải trí',
  'Sức khỏe',
  'Khác'
];

const SAMPLE_NOTIFS = [
  { label: 'MoMo: Cafe Highlands 45.000đ', text: 'MoMo: Bạn đã thanh toán thành công 45.000đ cho Highlands Coffee. Mã GD: 981245' },
  { label: 'VCB: Nhận lương +15.000.000 VND', text: 'SD TK 0123... +15,000,000 VND luc 29-11-2026 09:15. So du: 25,420,000 VND. ND: CT Luong T11' },
  { label: 'ShopeePay: Đơn hàng 180.000đ', text: 'ShopeePay: Thanh toán thành công 180.000đ đơn hàng Shopee #SPX99182' },
  { label: 'MB Bank: Tiền ăn trưa -65.000đ', text: 'Bien dong so du: TK 098... -65,000VND vao 12:15 29/11/2026. ND: Com van phong' }
];

function formatVnd(amount) {
  return (Number(amount) || 0).toLocaleString('vi-VN') + ' ₫';
}

export default function FinanceSection() {
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Manual Form
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [platform, setPlatform] = useState('momo');
  const [category, setCategory] = useState('Ăn uống');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Notification Scanner
  const [scannerText, setScannerText] = useState('');
  const [scanning, setScanning] = useState(false);

  // Filters
  const [filterPlatform, setFilterPlatform] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [sumRes, txRes] = await Promise.all([
        api.getFinanceSummary(),
        api.getFinanceTransactions({
          platform: filterPlatform !== 'all' ? filterPlatform : undefined,
          type: filterType !== 'all' ? filterType : undefined,
          q: searchQuery || undefined,
          limit: 100
        })
      ]);
      setSummary(sumRes.summary || null);
      setTransactions(txRes.items || []);
    } catch (err) {
      setError(err.message || 'Không thể tải dữ liệu tài chính.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [filterPlatform, filterType, searchQuery]);

  async function handleCreateManual(e) {
    e.preventDefault();
    const num = Number(amount.replace(/[^\d]/g, ''));
    if (!num || num <= 0) {
      setError('Vui lòng nhập số tiền hợp lệ.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.createFinanceTransaction({
        amount: num,
        type,
        platform,
        category,
        description: description.trim() || (type === 'income' ? 'Thu tiền' : 'Chi tiêu')
      });
      setAmount('');
      setDescription('');
      setSuccessMsg('Đã ghi nhận giao dịch thành công!');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData();
    } catch (err) {
      setError(err.message || 'Lỗi khi lưu giao dịch.');
    } finally {
      setSaving(false);
    }
  }

  async function handleScanNotification(e) {
    e.preventDefault();
    if (!scannerText.trim()) return;
    setScanning(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.parseFinanceNotification({
        text: scannerText.trim(),
        autoSave: true
      });
      setScannerText('');
      setSuccessMsg(`AI đã tự động bóc tách: ${res.parsed.platform.toUpperCase()} • ${formatVnd(res.parsed.amount)} (${res.parsed.category})`);
      setTimeout(() => setSuccessMsg(''), 4000);
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể phân tích thông báo.');
    } finally {
      setScanning(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Bạn có chắc muốn xóa giao dịch này?')) return;
    try {
      await api.deleteFinanceTransaction(id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể xóa giao dịch.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Overview Metric Cards */}
      <div className="grid-3">
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
            <TrendingUp size={24} />
          </div>
          <div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Tổng tiền vào (Thu nhập)</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#10b981', marginTop: 2 }}>
              +{formatVnd(summary?.totalIncome || 0)}
            </div>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(239, 68, 68, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
            <TrendingDown size={24} />
          </div>
          <div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Tổng chi tiêu</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#ef4444', marginTop: 2 }}>
              -{formatVnd(summary?.totalExpense || 0)}
            </div>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(124, 58, 237, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
            <Wallet size={24} />
          </div>
          <div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Số dư tiết kiệm ròng</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: (summary?.netSavings || 0) >= 0 ? 'var(--primary)' : '#ef4444', marginTop: 2 }}>
              {formatVnd(summary?.netSavings || 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {error && (
        <div className="alert alert-error" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={18} /> {successMsg}
        </div>
      )}

      {/* Input Panels Grid */}
      <div className="grid-2">
        {/* Panel 1: Notification Scanner (AI Bóc tách thông báo MoMo / Ngân hàng) */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--primary)" /> Quét thông báo ngân hàng / Ví điện tử
            </span>
          </div>
          <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
            Trên điện thoại, app tự động bóc tách từ thông báo. Tại đây bạn có thể dán thử thông báo SMS / Push Notification từ MoMo, ZaloPay, Vietcombank, MB Bank...
          </p>

          <form onSubmit={handleScanNotification} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <textarea
              className="input"
              rows={3}
              value={scannerText}
              onChange={(e) => setScannerText(e.target.value)}
              placeholder="Ví dụ: MoMo: Bạn đã thanh toán thành công 45.000đ cho The Coffee House..."
              style={{ resize: 'vertical' }}
            />

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="muted" style={{ fontSize: 11, alignSelf: 'center' }}>Thử mẫu nhanh:</span>
              {SAMPLE_NOTIFS.map((sn, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setScannerText(sn.text)}
                  className="preset-chip"
                  style={{ fontSize: 11, padding: '3px 8px' }}
                >
                  {sn.label}
                </button>
              ))}
            </div>

            <button type="submit" disabled={scanning || !scannerText.trim()} className="btn btn-primary" style={{ marginTop: 4 }}>
              <Sparkles size={16} /> {scanning ? 'Đang phân tích...' : 'AI bóc tách & Lưu giao dịch'}
            </button>
          </form>
        </div>

        {/* Panel 2: Manual Transaction Form */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Plus size={18} color="var(--primary)" /> Ghi chép thu chi thủ công
            </span>
          </div>

          <form onSubmit={handleCreateManual} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>Số tiền (VNĐ)</label>
                <input
                  type="number"
                  className="input"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="50000"
                  required
                />
              </div>
              <div style={{ width: 140 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>Loại</label>
                <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="expense">🔴 Chi tiêu</option>
                  <option value="income">🟢 Tiền vào (Thu)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>Nền tảng / Ví</label>
                <select className="select" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                  {Object.entries(PLATFORM_META).map(([id, p]) => (
                    <option key={id} value={id}>{p.icon} {p.name}</option>
                  ))}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>Danh mục</label>
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>Mô tả giao dịch</label>
              <input
                type="text"
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Cà phê sáng, Mua sách, Đổ xăng..."
              />
            </div>

            <button type="submit" disabled={saving || !amount} className="btn btn-primary" style={{ marginTop: 4 }}>
              <Plus size={16} /> {saving ? 'Đang lưu...' : 'Thêm giao dịch'}
            </button>
          </form>
        </div>
      </div>

      {/* Category Breakdown Bar */}
      {summary?.categoryBreakdown?.length > 0 && (
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>
            Phân bổ chi tiêu theo danh mục
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {summary.categoryBreakdown.map((cb) => (
              <div key={cb.category}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{cb.category}</span>
                  <span className="muted">{formatVnd(cb.amount)} ({cb.percentage}%)</span>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: 'var(--surface-2)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${cb.percentage}%`,
                      background: 'var(--primary)',
                      borderRadius: 4
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transaction History & Filter Bar */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Lịch sử giao dịch ({transactions.length})
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: 180 }}>
              <input
                type="text"
                className="input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm..."
                style={{ paddingLeft: 28, fontSize: 12 }}
              />
              <Search size={14} className="muted" style={{ position: 'absolute', left: 8, top: 10 }} />
            </div>

            <select
              className="select"
              style={{ width: 130, fontSize: 12 }}
              value={filterPlatform}
              onChange={(e) => setFilterPlatform(e.target.value)}
            >
              <option value="all">Tất cả ví/ngân hàng</option>
              {Object.entries(PLATFORM_META).map(([id, p]) => (
                <option key={id} value={id}>{p.name}</option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 120, fontSize: 12 }}
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="all">Tất cả loại</option>
              <option value="expense">🔴 Chi tiêu</option>
              <option value="income">🟢 Tiền vào</option>
            </select>
          </div>
        </div>

        {transactions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
            Chưa có giao dịch nào phù hợp với bộ lọc.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {transactions.map((t) => {
              const pMeta = PLATFORM_META[t.platform] || PLATFORM_META.other;
              const isIncome = t.type === 'income';
              return (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 12,
                        background: 'rgba(255,255,255,0.9)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                        border: `1.5px solid ${pMeta.color}`
                      }}
                    >
                      {pMeta.icon}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                        {t.description || pMeta.name}
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2, display: 'flex', gap: 8 }}>
                        <span>{pMeta.name}</span>
                        <span>•</span>
                        <span>{t.category}</span>
                        <span>•</span>
                        <span>{new Date(t.transactionTime).toLocaleString('vi-VN')}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: 16,
                          color: isIncome ? '#10b981' : '#ef4444'
                        }}
                      >
                        {isIncome ? '+' : '-'}{formatVnd(t.amount)}
                      </div>
                      <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase' }}>
                        {t.source === 'notification' ? 'Quét tự động' : 'Thủ công'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      className="btn"
                      style={{ padding: '6px 8px', color: '#ef4444', background: 'transparent' }}
                      title="Xóa giao dịch"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
