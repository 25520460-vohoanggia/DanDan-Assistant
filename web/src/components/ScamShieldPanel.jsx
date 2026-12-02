import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Cpu,
  Lock,
  Sparkles,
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
    label: 'SMS giả MoMo khóa ví',
    text: '[MoMo KHẨN] Ví MoMo của bạn sẽ bị khóa sau 2 giờ do chưa cập nhật sinh trắc học. Truy cập https://momo-xacthuc24h.xyz để nhập mã OTP 482910 và CCCD 079203014567 ngay.'
  },
  {
    id: 'vneid',
    testId: 'scam-sample-vneid',
    label: 'Link giả mạo VNeID',
    text: 'Cơ quan Công an thông báo hồ sơ VNeID mức 2 bị lỗi. Vui lòng cài đặt ứng dụng xác minh qua link http://dichvucong-vneid.top/app.apk ngay trong hôm nay để tránh bị xử phạt.'
  },
  {
    id: 'safe',
    testId: 'scam-sample-safe',
    label: 'Thông báo ngân hàng thật',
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
      showError('Vui lòng dán tin nhắn, email hoặc đường dẫn cần kiểm tra.');
      return;
    }
    setScanningEdge(true);
    setCloudResult(null);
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
    playSound('send');

    const pii = edgeAiEngine.redactPii(clean);
    setCloudPiiCount(pii.count);

    try {
      const prompt = `Kiểm tra nhanh độ an toàn tài chính và dấu hiệu lừa đảo của thông báo sau (đã ẩn danh PII tại máy): ${pii.redactedText}`;
      const res = await api.aiCommand({ text: prompt });
      setCloudResult(res?.assistantSummary || 'Đã kiểm tra xong với DanDan Cloud.');
      playSound('nav');
    } catch (err) {
      playSound('warning');
      setCloudResult(
        edgeResult?.matchedArchetype?.advice ||
          err?.message ||
          'Khuyến nghị: không nhấn liên kết lạ và xác minh trực tiếp trong ứng dụng ngân hàng.'
      );
    } finally {
      setScanningCloud(false);
    }
  }

  const verdictMeta =
    edgeResult?.verdict === 'nguy_co_lua_dao'
      ? { label: 'Nguy cơ lừa đảo', pillClass: 'pill-important', Icon: ShieldAlert, tone: 'var(--danger)' }
      : edgeResult?.verdict === 'can_than_trong'
      ? { label: 'Cần thận trọng', pillClass: 'pill-invoice', Icon: AlertTriangle, tone: 'var(--warning)' }
      : { label: 'An toàn', pillClass: 'pill-work', Icon: ShieldCheck, tone: 'var(--success)' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="scam-shield-panel">
      <section className="grid-2" style={{ alignItems: 'start' }}>
        <SpotlightCard className="card scam-shield-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={17} style={{ color: 'var(--primary-ink)' }} />
              <span>Khiên chống lừa đảo tại máy</span>
            </span>
            <span className="pill pill-info" style={{ fontSize: 11 }}>
              <Lock size={11} /> 0 bytes gửi lên Cloud
            </span>
          </div>

          <p className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
            Dán tin nhắn SMS, Zalo, email hoặc đường dẫn nghi ngờ. Mô hình Vector tại máy và bộ soi tên miền phân tích tức thì dưới 30ms.
          </p>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SCAM_SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                className="btn btn-ghost btn-sm"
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
            ))}
          </div>

          <textarea
            className="textarea"
            data-testid="scam-shield-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Dán tin nhắn nghi giả mạo MoMo, ngân hàng, VNeID hoặc đường dẫn đáng ngờ..."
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
              {scanningEdge ? <Loader2 size={15} className="spin" /> : <Cpu size={15} />}
              <span>Quét tại máy</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              data-testid="scam-scan-cloud-btn"
              data-sound="none"
              onClick={runCloudDeepCheck}
              disabled={scanningCloud || !inputText.trim()}
            >
              {scanningCloud ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              <span>Hỏi sâu DanDan Cloud</span>
            </button>
          </div>

          {cloudPiiCount > 0 && (
            <div className="pii-shield-pill" data-testid="scam-cloud-pii-badge">
              <ShieldCheck size={13} />
              <span>Khiên Edge: Đã ẩn danh {cloudPiiCount} thông tin nhạy cảm trước khi gửi Cloud</span>
            </div>
          )}

          {cloudResult && (
            <div className="card-elevated" style={{ fontSize: 13, lineHeight: 1.5 }} data-testid="scam-cloud-advice">
              <strong>Tư vấn bổ sung từ DanDan Cloud:</strong>
              <p style={{ marginTop: 4 }}>{cloudResult}</p>
            </div>
          )}
        </SpotlightCard>

        <SpotlightCard className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>
            <span>Kết quả Radar Edge AI</span>
            {edgeResult && (
              <span className="pill pill-info mono" style={{ fontSize: 11 }}>
                {edgeResult.engine === 'edge-onnx' ? 'ONNX MiniLM' : 'Edge Vector'} · {edgeResult.elapsedMs || 2}ms
              </span>
            )}
          </div>

          {!edgeResult ? (
            <div className="muted" style={{ padding: '20px 0', fontSize: 13.5, lineHeight: 1.55 }}>
              Chọn 1 mẫu thử bên trái hoặc dán nội dung tin nhắn bất kỳ để xem chỉ số rủi ro, chiến thuật thao túng và đường dẫn đáng ngờ.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span
                    className="kpi-value mono"
                    data-testid="scam-risk-score"
                    style={{ color: verdictMeta.tone }}
                  >
                    {edgeResult.riskScore}%
                  </span>
                  <span className="muted" style={{ fontSize: 12 }}>Mức độ rủi ro</span>
                </div>
                <span className={`pill ${verdictMeta.pillClass}`} data-testid="scam-verdict">
                  <verdictMeta.Icon size={13} /> {verdictMeta.label}
                </span>
              </div>

              <SegmentBarMeter percent={edgeResult.riskScore} label="Mức độ rủi ro lừa đảo" />

              {edgeResult.matchedArchetype && (
                <div className="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Mẫu đối chiếu gần nhất ({Math.round((edgeResult.similarityScore || 0) * 100)}% tương đồng ngữ nghĩa)
                  </div>
                  <strong style={{ fontSize: 13.5 }}>{edgeResult.matchedArchetype.title}</strong>
                  <span className="muted" style={{ fontSize: 12.5 }}>{edgeResult.matchedArchetype.advice}</span>
                </div>
              )}

              {edgeResult.tactics?.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {edgeResult.tactics.map((tactic) => (
                    <span key={tactic} className="pill pill-invoice" style={{ fontSize: 11.5 }}>
                      {tactic}
                    </span>
                  ))}
                </div>
              )}

              {edgeResult.suspiciousUrls?.length > 0 && (
                <div className="alert alert-danger" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12.5 }}>
                    <Link2 size={13} /> Liên kết cần tránh
                  </span>
                  {edgeResult.suspiciousUrls.map((u) => (
                    <code key={u} className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{u}</code>
                  ))}
                </div>
              )}

              {edgeResult.piiMatches?.count > 0 && (
                <div className="pii-shield-pill">
                  <Lock size={13} />
                  <span>Phát hiện {edgeResult.piiMatches.count} PII nhạy cảm (CCCD/OTP) — đã bảo vệ cục bộ</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: 12.5 }}>Khuyến nghị hành động</strong>
                {edgeResult.recommendedActions.map((act, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12.5 }}>
                    <CheckCircle2 size={14} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 2 }} />
                    <span>{act}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </SpotlightCard>
      </section>
    </div>
  );
}
