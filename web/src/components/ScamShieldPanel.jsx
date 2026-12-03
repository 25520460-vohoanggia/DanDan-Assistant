import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Link2,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { api } from '../api';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import SegmentBarMeter from './SegmentBarMeter';
import { SpotlightCard } from './MotionPrimitives';

const SCAM_SAMPLES = [
  {
    id: 'momo',
    testId: 'scam-sample-momo',
    label: 'Giả MoMo',
    text: '[MoMo KHẨN] Ví MoMo của bạn sẽ bị khóa sau 2 giờ do chưa cập nhật sinh trắc học. Truy cập https://momo-xacthuc24h.xyz để nhập mã OTP 482910 và CCCD 079203014567 ngay.'
  },
  {
    id: 'vneid',
    testId: 'scam-sample-vneid',
    label: 'Giả VNeID',
    text: 'Cơ quan Công an thông báo hồ sơ VNeID mức 2 bị lỗi. Vui lòng cài đặt ứng dụng xác minh qua link http://dichvucong-vneid.top/app.apk ngay trong hôm nay để tránh bị xử phạt.'
  },
  {
    id: 'safe',
    testId: 'scam-sample-safe',
    label: 'Ngân hàng thật',
    text: 'Vietcombank: SD TK 0123***789 +3,500,000 VND luc 09:15. ND: Nhan phu cap thuc tap thang 12.'
  }
];

export default function ScamShieldPanel({ initialText = '' }) {
  const { showError } = useToast();
  const { play: playSound } = useSound();

  const [inputText, setInputText] = useState(initialText || '');
  const [scanningEdge, setScanningEdge] = useState(false);
  const [edgeResult, setEdgeResult] = useState(null);
  const [scanningCloud, setScanningCloud] = useState(false);
  const [cloudResult, setCloudResult] = useState(null);
  const [cloudError, setCloudError] = useState('');
  const [cloudPiiCount, setCloudPiiCount] = useState(0);

  useEffect(() => {
    if (initialText) {
      setInputText(initialText);
      runEdgeScan(initialText);
    }
  }, [initialText]);

  async function runEdgeScan(overrideText) {
    const clean = String(typeof overrideText === 'string' ? overrideText : inputText).trim();
    if (!clean) {
      playSound('warning');
      showError('Vui lòng dán tin nhắn hoặc đường dẫn cần kiểm tra.');
      return;
    }
    setScanningEdge(true);
    setCloudResult(null);
    setCloudError('');
    setCloudPiiCount(0);
    try {
      const res = await edgeAiEngine.analyzeScamOnDevice(clean);
      setEdgeResult(res);
      playSound(res?.verdict === 'nguy_co_lua_dao' ? 'warning' : 'success');
    } finally {
      setScanningEdge(false);
    }
  }

  async function runCloudDeepCheck() {
    const clean = inputText.trim();
    if (!clean || scanningCloud) return;
    setScanningCloud(true);
    setCloudError('');
    playSound('send');

    const pii = edgeAiEngine.redactPii(clean);
    setCloudPiiCount(pii.count);

    try {
      const prompt = `Kiểm tra nhanh độ an toàn tài chính và dấu hiệu lừa đảo của thông báo sau (đã ẩn danh PII tại máy): ${pii.redactedText}`;
      const res = await api.aiCommand({ text: prompt });
      setCloudResult(res?.assistantSummary || 'Đã phân tích chuyên sâu.');
      playSound('nav');
    } catch (err) {
      playSound('warning');
      setCloudError(err?.message || 'Không thể kết nối máy chủ phân tích chuyên sâu.');
      setCloudResult(
        edgeResult?.matchedArchetype?.advice ||
          'Khuyến nghị: không nhấn liên kết lạ và xác minh trực tiếp trong ứng dụng ngân hàng.'
      );
    } finally {
      setScanningCloud(false);
    }
  }

  const verdictMeta =
    edgeResult?.verdict === 'nguy_co_lua_dao'
      ? { label: 'Nguy cơ lừa đảo', Icon: ShieldAlert, tone: 'var(--danger)' }
      : edgeResult?.verdict === 'can_than_trong'
      ? { label: 'Cần thận trọng', Icon: AlertTriangle, tone: 'var(--warning)' }
      : { label: 'An toàn', Icon: ShieldCheck, tone: 'var(--success)' };

  const findings = useMemo(() => {
    if (!edgeResult) return [];
    const list = [];
    if (edgeResult.matchedArchetype?.title) {
      list.push({
        title: edgeResult.matchedArchetype.title,
        detail: `${Math.round((edgeResult.similarityScore || 0) * 100)}% khớp`
      });
    }
    (edgeResult.tactics || []).forEach((tactic) => {
      if (list.length < 3 && !list.some((item) => item.title === tactic)) {
        list.push({ title: tactic, detail: null });
      }
    });
    return list.slice(0, 3);
  }, [edgeResult]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="scam-shield-panel">
      <section className="grid-2" style={{ alignItems: 'start' }}>
        <SpotlightCard className="card scam-shield-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={17} style={{ color: 'var(--primary-ink)' }} />
              <span>Kiểm tra tin nhắn &amp; liên kết</span>
            </span>
          </div>

          <textarea
            className="textarea"
            data-testid="scam-shield-input"
            aria-label="Tin nhắn hoặc đường dẫn cần kiểm tra lừa đảo"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Dán tin nhắn SMS, Zalo, email hoặc đường dẫn nghi ngờ..."
          />

          <div className="scam-sample-row">
            <span className="muted">Thử mẫu:</span>
            {SCAM_SAMPLES.map((s, idx) => (
              <React.Fragment key={s.id}>
                {idx > 0 && <span className="muted" aria-hidden="true">·</span>}
                <button
                  type="button"
                  className="scam-sample-link"
                  data-testid={s.testId}
                  data-sound="none"
                  onClick={() => {
                    playSound('tap');
                    setInputText(s.text);
                    runEdgeScan(s.text);
                  }}
                >
                  {s.label}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              data-testid="scam-scan-edge-btn"
              data-sound="none"
              onClick={() => runEdgeScan()}
              disabled={scanningEdge || !inputText.trim()}
            >
              {scanningEdge && <Loader2 size={15} className="spin" />}
              <span>Kiểm tra ngay</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              data-testid="scam-scan-cloud-btn"
              data-sound="none"
              onClick={runCloudDeepCheck}
              disabled={scanningCloud || !inputText.trim()}
            >
              {scanningCloud && <Loader2 size={15} className="spin" />}
              <span>Phân tích chuyên sâu</span>
            </button>
          </div>

          {cloudPiiCount > 0 && (
            <div className="scam-privacy-line" data-testid="scam-cloud-pii-badge">
              <Lock size={13} />
              <span>Đã ẩn danh {cloudPiiCount} thông tin nhạy cảm trước khi gửi</span>
            </div>
          )}

          {cloudError && (
            <div className="alert alert-danger" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', fontSize: 12.5 }}>
              <span>{cloudError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={runCloudDeepCheck} disabled={scanningCloud}>
                Thử lại
              </button>
            </div>
          )}

          {cloudResult && (
            <div className="scam-cloud-box" data-testid="scam-cloud-advice">
              <strong>Nhận định chuyên sâu</strong>
              <p style={{ marginTop: 4 }}>{cloudResult}</p>
            </div>
          )}
        </SpotlightCard>

        <SpotlightCard className="card scam-verdict-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!edgeResult ? (
            <div className="muted" style={{ padding: '24px 0', fontSize: 13.5, lineHeight: 1.55 }}>
              Dán tin nhắn hoặc chọn mẫu thử để kiểm tra độ an toàn.
            </div>
          ) : (
            <>
              <div className="scam-verdict-head">
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} data-testid="scam-verdict">
                  <verdictMeta.Icon size={18} style={{ color: verdictMeta.tone }} />
                  <strong style={{ fontSize: 16, color: 'var(--text)' }}>{verdictMeta.label}</strong>
                </div>

                <span
                  className="scam-score-value mono"
                  data-testid="scam-risk-score"
                  style={{ color: verdictMeta.tone }}
                >
                  {edgeResult.riskScore}%
                </span>
              </div>

              <SegmentBarMeter percent={edgeResult.riskScore} label="Mức độ rủi ro lừa đảo" />

              {findings.length > 0 && (
                <div className="scam-findings-list" data-testid="scam-findings-list">
                  {findings.map((item, idx) => (
                    <div key={idx} className="scam-finding-row">
                      <AlertTriangle size={14} style={{ color: verdictMeta.tone, flexShrink: 0 }} />
                      <span className="scam-finding-title">{item.title}</span>
                      {item.detail && <span className="muted mono scam-finding-meta">{item.detail}</span>}
                    </div>
                  ))}
                </div>
              )}

              {edgeResult.suspiciousUrls?.length > 0 && (
                <div className="scam-url-callout">
                  <Link2 size={13} style={{ flexShrink: 0 }} />
                  <span style={{ fontWeight: 600 }}>Liên kết lạ:</span>
                  <code className="mono">{edgeResult.suspiciousUrls[0]}</code>
                </div>
              )}

              {edgeResult.piiMatches?.count > 0 && (
                <div className="scam-privacy-line">
                  <Lock size={13} />
                  <span>Phát hiện {edgeResult.piiMatches.count} thông tin nhạy cảm — xử lý cục bộ tại máy</span>
                </div>
              )}

              {edgeResult.recommendedActions?.length > 0 && (
                <div className="scam-actions-list">
                  {edgeResult.recommendedActions.slice(0, 2).map((act, idx) => (
                    <div key={idx} className="scam-action-item">
                      <CheckCircle2 size={14} style={{ color: 'var(--success-fill)', flexShrink: 0, marginTop: 2 }} />
                      <span>{act}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="scam-verdict-footer muted mono">
                Phân tích tại máy · {edgeResult.elapsedMs || 2}ms
              </div>
            </>
          )}
        </SpotlightCard>
      </section>
    </div>
  );
}
