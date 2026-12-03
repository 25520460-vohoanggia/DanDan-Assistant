import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Link2,
  CheckCircle2,
  Loader2,
  Mail
} from 'lucide-react';
import { api } from '../api';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import SegmentBarMeter from './SegmentBarMeter';
import { SpotlightCard } from './MotionPrimitives';

export default function ScamShieldPanel({ initialText = '' }) {
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();

  const [inputText, setInputText] = useState(initialText || '');
  const [scanningEdge, setScanningEdge] = useState(false);
  const [edgeResult, setEdgeResult] = useState(null);
  const [scanningCloud, setScanningCloud] = useState(false);
  const [cloudResult, setCloudResult] = useState(null);
  const [cloudError, setCloudError] = useState('');
  const [cloudPiiCount, setCloudPiiCount] = useState(0);
  const [sendingEmailReport, setSendingEmailReport] = useState(false);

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
      const baseline = edgeResult || (await edgeAiEngine.analyzeScamOnDevice(clean));
      if (!edgeResult) setEdgeResult(baseline);
      const res = await api.aiScamScan({
        redactedText: pii.redactedText,
        localSignals: baseline
      });
      setCloudResult({
        summary: res?.summary || 'Đã hoàn tất phân tích bảo mật.',
        redFlags: Array.isArray(res?.redFlags) ? res.redFlags : [],
        recommendations: Array.isArray(res?.recommendations) ? res.recommendations : [],
        source: res?.source || 'on-device'
      });
      playSound('nav');
    } catch (err) {
      playSound('warning');
      setCloudError(err?.message || 'Không thể kết nối máy chủ phân tích chuyên sâu.');
    } finally {
      setScanningCloud(false);
    }
  }

  async function handleSendAlertEmail() {
    if (!edgeResult || sendingEmailReport) return;
    setSendingEmailReport(true);
    playSound('send');
    try {
      const summaryText =
        cloudResult?.summary ||
        (edgeResult.tactics?.length ? edgeResult.tactics.join(' · ') : 'Kết quả quét bảo mật từ Khiên DanDan.');
      const res = await api.sendScamAlertEmail({
        verdict: edgeResult.verdict,
        riskScore: edgeResult.riskScore,
        summary: summaryText,
        suspiciousUrls: edgeResult.suspiciousUrls || []
      });
      playSound('success');
      showSuccess(`Đã gửi báo cáo bảo mật về Email (${res?.to || 'hộp thư của bạn'}).`);
    } catch (err) {
      playSound('warning');
      showError(err?.message || 'Không thể gửi báo cáo về Email.');
    } finally {
      setSendingEmailReport(false);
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
              <strong>
                {cloudResult.source === 'gemini-2.5-flash'
                  ? 'Nhận định chuyên sâu (DanDan AI)'
                  : 'Nhận định bảo mật tại máy'}
              </strong>
              <p style={{ marginTop: 4 }}>{cloudResult.summary}</p>
              {cloudResult.redFlags?.length > 0 && (
                <div style={{ marginTop: 6, fontSize: 12.5 }}>
                  <span className="muted">Dấu hiệu: </span>
                  {cloudResult.redFlags.join(' · ')}
                </div>
              )}
            </div>
          )}
        </SpotlightCard>

        <SpotlightCard className="card scam-verdict-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!edgeResult ? (
            <div className="muted" style={{ padding: '24px 0', fontSize: 13.5, lineHeight: 1.55 }}>
              Dán tin nhắn SMS, Zalo, email hoặc đường dẫn nghi ngờ để kiểm tra độ an toàn.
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

              <div className="scam-verdict-footer-row">
                <div className="scam-verdict-footer muted mono">
                  Phân tích tại máy · {edgeResult.elapsedMs || 2}ms
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  data-testid="scam-send-email-btn"
                  data-sound="none"
                  onClick={handleSendAlertEmail}
                  disabled={sendingEmailReport}
                >
                  {sendingEmailReport ? <Loader2 size={13} className="spin" /> : <Mail size={13} />}
                  <span>Gửi báo cáo về Email</span>
                </button>
              </div>
            </>
          )}
        </SpotlightCard>
      </section>
    </div>
  );
}
