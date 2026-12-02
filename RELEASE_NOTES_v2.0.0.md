# DanDan v2.0.0 — Hybrid Edge + Cloud AI Personal Operating System

> **Đội NoPainNoGain** · **MoMo Tech Contest 2026** (*Human Centered. AI Powered*)  
> **Live Demo:** https://troly-canhan-ai.vercel.app

## Điểm nhấn phát hành

- **In-Browser ONNX Edge AI Worker:** Chạy `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (`q8`, 384-dim) trực tiếp trên trình duyệt (WebGPU / WASM + fallback cục bộ `<1s` boot) cho **Local Semantic RAG**, **On-Device PII Redaction**, và **On-Device Vietnamese Scam Radar (`<30ms`, `0 bytes` gửi Cloud)**.
- **Agentic Cloud Co-Pilot (`Gemini 2.5 Flash`):** Hỗ trợ câu lệnh đa ý định, thị giác biên lai, phát hiện trùng khung giờ, **Human-in-the-Loop** xác nhận trước khi lưu và **Domain Guardrail**.
- **6 Phân khu sản phẩm tinh gọn:** `Hôm nay`, `Bản tin sáng` (Tech & Chứng khoán + đọc giọng Việt), `DanDan` (**3D Crystal-Liquid WebGL Orb** + `Ctrl+K`), `Lịch & Tập trung`, `Tài chính & Khiên chống lừa đảo`, và `Hộp thư & Ghi chú` (**Email Autopilot** + kho ghi chú Vector).
- **Trải nghiệm `<16ms` Optimistic UI & 2 Theme sáng:** Đồng bộ mượt với **Supabase PostgreSQL + RLS** trên Vercel (`sin1`), chuẩn **0px tràn ngang** trên Desktop (`1440×900`) và Mobile (`390×844`).

## Kiểm thử & Xác minh

- `npm test`: **18/18** test backend, Domain Guardrail & SQLite store đạt (`exit 0`).
- `npm run build`: Build Vite production sạch lỗi (`dist/`).
- `impeccable detect --json web/src`: **0 cảnh báo / 0 lỗi** (`[]`).
- **Playwright Desktop (`1440×900`) & Mobile (`390×844`):** `0` console/page errors, `0px` tràn ngang, đã xác minh trực quan qua 6 ảnh tại `docs/screenshots/`.
