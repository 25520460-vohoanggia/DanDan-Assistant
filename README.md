# DanDan — Hybrid Edge + Cloud AI Personal Operating System | Đội NoPainNoGain (MoMo Tech Contest 2026)

> **Track:** Personal AI Assistant (*Human Centered. AI Powered* — kết hợp **AI Assistant**, **Cybersecurity/Privacy** & **Anti-Scam**)  
> **Đội thi:** **NoPainNoGain** · **Hybrid Browser Edge AI + Cloud Serverless API** · Triển khai online trên Vercel (`sin1`) + Supabase PostgreSQL (`@supabase/supabase-js` & `pg`, kèm `node:sqlite` cho kiểm thử cục bộ).

**DanDan** là hệ điều hành trợ lý cá nhân lai (**Hybrid Edge + Cloud AI**) do đội **NoPainNoGain** phát triển, giúp quản lý **Công việc & Thời gian**, **Bản tin sáng Công nghệ & Chứng khoán**, **Email Autopilot**, **Kho ghi chú Vector**, và **An toàn tài chính / Chống lừa đảo**. Khác biệt cốt lõi của DanDan là **chạy mô hình nhúng đa ngữ ONNX trực tiếp trong trình duyệt (Web Worker WebGPU/WASM)** để thực hiện **Local Semantic RAG**, **Ẩn danh PII cục bộ trước khi gửi Cloud**, và **Quét lừa đảo 0-byte tại máy** trước khi phối hợp với **Gemini 2.5 Flash**.

---

## Kiến trúc Hybrid Edge + Cloud AI & Điểm nhấn Kỹ thuật

- **In-Browser Edge AI Engine (`web/src/workers/edgeAi.worker.js`, `web/src/services/edgeAiEngine.js`, `web/src/services/edgeAiHeuristics.js`):**
  - Vận hành mô hình **`Xenova/paraphrase-multilingual-MiniLM-L12-v2`** (`@huggingface/transformers` v3, lượng tử hóa `q8`, 384 chiều) lười nạp trong **Web Worker** (ưu tiên **WebGPU**, tự động lùi về **WASM** và **Edge Cục bộ** khi ngoại tuyến — không chặn lần tải trang đầu tiên `<1s`).
  - **Local Semantic Vector Search (Local RAG):** Tự động đánh chỉ mục vector cho `personal_notes`, `emails`, `schedules`, và `briefArticles` ngay trên máy, tính **Cosine Similarity** `<15ms` cho **Hỏi DanDan từ ghi chú** và tái xếp hạng Watchlist.
  - **On-Device PII Redaction Guard (`redactPiiLocally`):** Trước khi gửi văn bản từ `AiCommandOverlay` hoặc `AssistantStudio` lên `/api/ai/command`, tự động che giấu CCCD 12 số (`[REDACTED_CCCD_N]`), mã OTP (`[REDACTED_OTP_N]`), số thẻ/tài khoản ngân hàng (`[REDACTED_BANK_N]`) và mật khẩu ngay tại trình duyệt.
  - **On-Device Vietnamese Scam & Phishing Radar (`analyzeScamOnDevice`):** Đối chiếu ngữ nghĩa với **12 nhóm kịch bản lừa đảo số tại Việt Nam** (giả MoMo/Ngân hàng khóa ví, giả VNeID cài `.apk`, tên miền `.xyz`/`.top`/homoglyph, ép đọc OTP) kết hợp kiểm tra URL trong `<30ms` và **0 bytes gửi lên Cloud**.
  - **Hybrid AI Telemetry Popover (`EdgeAiStatusPill.jsx`):** Thanh giám sát trực tiếp trên header hiển thị Runtime (`WebGPU`/`WASM`/`Edge Cục bộ`), số Vector đã lập chỉ mục, số PII đã ẩn danh, số lừa đảo đã chặn và độ trễ xử lý tại máy.
- **Agentic Multi-Intent Cloud Engine (`backend/src/services/aiAgentService.js`):**
  - Xử lý câu lệnh đa ý định và ảnh biên lai (`@google/genai` — `gemini-2.5-flash`), kiểm tra trùng lịch, cảnh báo giao dịch bất thường và giữ ranh giới **Domain Guardrail**.
- **6 Phân khu Làm việc + 3D Crystal-Liquid Orb (`web/src/`):**
  1. `Hôm nay`: **Bản tin tóm tắt**, lối tắt `Bản tin sáng & Khiên AI`, rà soát xung đột, KPI tài chính (`Số dư ròng = Thu - Chi`, `Ngân sách tuần`).
  2. `Bản tin sáng` (`MorningBriefView.jsx`, `/api/brief/*`): **Executive Morning Digest** 3 gạch đầu dòng, đọc giọng Việt (`window.speechSynthesis`), **Watchlist** (`VN-Index`, `FPT`, `VCB`, `AI & Bán dẫn`, `Fintech & MoMo`, `Vàng & Tỷ giá`) tái xếp hạng tức thì bằng Edge Vector, lưu ghi chú / đặt lịch 1 chạm.
  3. `DanDan`: Khung chat toàn màn hình + **3D Crystal-Liquid WebGL Orb** (`Ctrl+K` / nút **Hỏi DanDan**) với PII Guard trước Cloud & Local RAG chip.
  4. `Lịch & Tập trung`: Quản lý lịch trình `<16ms` Optimistic UI, Pomodoro đếm ngược và đồng bộ `.ics` / Google Calendar.
  5. `Tài chính & Khiên AI` (`FinanceView.jsx`, `ScamShieldPanel.jsx`): Chuyển đổi mượt giữa **Dòng tiền & Ngân sách** (đa ví MoMo/VCB/MB, quét SMS biến động số dư) và **Khiên chống lừa đảo** (quét tại máy + tùy chọn hỏi sâu Cloud đã ẩn danh PII).
  6. `Hộp thư & Ghi chú` (`InboxNotesView.jsx`, `EmailTriageSection.jsx`, `/api/emails/autopilot-sync`): **Ghi chú Vector AI** + **Email Autopilot** tự gom 5 email mẫu (Chung kết TechDay, Phỏng vấn AI, Cước Internet FPT 235k, cảnh báo lừa đảo `vcb-xacthuc-247.xyz`) theo 4 nhóm, đồng bộ 1 chạm và cách ly email lừa đảo.
- **Trải nghiệm Giám khảo & Hiệu năng `<16ms`:**
  - `GET /api/workspace/bootstrap` nạp dữ liệu 1 lần, 2 giao diện sáng tinh gọn (**Sứ Tối Giản** mặc định & **Phấn Biên Tập**), 12 hiệu ứng **Apple Sound Engine** (`soundEngine.js`), Docker/Mobile dock 5 nút gọn gàng (`0px` tràn ngang).

---

## Hướng dẫn Triển khai Online (Supabase PostgreSQL + Vercel)

### 1. Cơ sở dữ liệu Supabase
1. Mở project trên [Supabase](https://supabase.com/).
2. Vào **SQL Editor** và chạy file [`backend/supabase_migration_production.sql`](backend/supabase_migration_production.sql) (hoặc [`backend/supabase_schema.sql`](backend/supabase_schema.sql) nếu khởi tạo từ đầu) để tạo và đồng bộ đầy đủ bảng (`users`, `schedules`, `timers`, `sync_logs`, `news_items`, `email_messages`, `user_preferences`, `finance_transactions`, `health_logs`, `personal_notes`) cùng **Row Level Security (RLS)**.

### 2. Deploy lên Vercel
Import repository vào Vercel (cấu hình sẵn [`vercel.json`](vercel.json) và [`api/index.js`](api/index.js)) và thiết lập các biến môi trường sau trong Vercel Project Settings:

| Biến môi trường | Bắt buộc | Mô tả |
|---|---|---|
| `SUPABASE_URL` | Có (hoặc `DATABASE_URL`) | URL project Supabase của bạn |
| `SUPABASE_ANON_KEY` / `SUPABASE_PUBLISHABLE_KEY` | Có (khi dùng Supabase Auth/Data API) | Supabase Anon / Publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Khuyên dùng | Dùng cho luồng khách mời & đặt lại dữ liệu demo |
| `DATABASE_URL` | Tuỳ chọn | Chuỗi kết nối PostgreSQL trực tiếp (khi không dùng Data API) |
| `JWT_SECRET` | **Bắt buộc** | Chuỗi bí mật ký JWT (tối thiểu 32 ký tự) |
| `GEMINI_API_KEY` | Khuyên dùng | Google Gemini API key cho Gemini 2.5 Flash & Vision |
| `GEMINI_MODEL_ID` | Tuỳ chọn | Mặc định `gemini-2.5-flash` |
| `DISABLE_BACKGROUND_JOBS` | `true` trên Vercel | Tắt `setInterval` nền trong môi trường serverless |

> **Lưu ý bảo mật:** Mọi file `.env*` (trừ [`backend/.env.example`](backend/.env.example)) được bỏ qua bởi `.gitignore`. Không đưa API key hay service secret thật vào mã nguồn.

---

## Chạy & Kiểm thử Local (Node.js v20+)

```bash
npm install
npm test        # Chạy bộ test Backend API, DanDan Guardrail & node:sqlite Store
npm run build   # Build bản production Web (web/ -> dist/)
npm run dev     # Chạy hợp nhất Express API + Vite Web tại http://localhost:4000
```

---

## Kịch bản Demo 3 phút cho Giám khảo (Judge Walkthrough)

1. Mở trang web **DanDan** -> bấm **"Trải nghiệm ngay"** (không cần đăng ký) để vào ngay màn hình `Hôm nay` với dữ liệu tổng hợp.
2. Quan sát thẻ **Bản tin từ DanDan**, mục **Rà soát bởi DanDan** và 4 KPI thực tế (`Số dư ròng = Thu nhập - Chi tiêu`).
3. Bấm **Hỏi DanDan** (`Ctrl+K`) ở thanh trên cùng (hoặc nút **+ DanDan** ở dock di động):
   - Thử hỏi `"Bạn là ai? DanDan làm được những gì?"` -> DanDan tự giới thiệu bằng giọng điều phối súc tích, không từ chối nhầm và không lộ thông tin mô hình nền tảng.
   - Thử hỏi `"Viết code Python sắp xếp mảng"` -> DanDan chặn lịch sự đúng ranh giới trợ lý cá nhân.
4. Mở **Kịch bản mẫu** -> chọn **"Phát hiện trùng lịch"** (`14:30 ngày mai`):
   - DanDan cảnh báo trùng với *Họp cố vấn hướng dẫn đồ án (14:00 ngày mai)* -> bấm **Đổi sang 09:00 – 10:00** -> bấm **Xác nhận & Lưu** -> tải lại trang (`F5`) để kiểm chứng dữ liệu bền vững trên Supabase/DB.
5. Sang **Ghi chú & Thư** -> nhập `"Hạn đóng tiền điện"` trong mục **Hỏi DanDan từ ghi chú của bạn** để xem câu trả lời trích nguồn chính xác từ kho ghi chú.

---

## Khai báo Minh bạch (MoMo Tech Contest 2026 Declarations)

- **Nguồn gốc mã nguồn:** Phát triển nâng cấp từ codebase nền ban đầu của nhóm **NoPainNoGain** (`troly_canhan_AI`) gồm khung backend Auth/Schedules/Timers/Weather/Finance/Emails/Android (`mobile/`). Toàn bộ kiến trúc **Hybrid Edge + Cloud AI** (`edgeAi.worker.js`, `edgeAiEngine.js`, `edgeAiHeuristics.js`, `EdgeAiStatusPill.jsx`), **Bản tin sáng** (`/api/brief/*`, `MorningBriefView.jsx`), **Email Autopilot** (`/api/emails/autopilot-sync`), **Khiên chống lừa đảo** (`ScamShieldPanel.jsx`), Agentic Engine (`aiAgentService.js`, `/api/ai/*`), Kho ghi chú Vector (`/api/notes/*`), Supabase + RLS, Optimistic UI `<16ms` và 3D Crystal-Liquid WebGL Orb được xây dựng và tinh chỉnh mới cho cuộc thi.
- **Thư viện mã nguồn mở chính:**
  - Frontend & Edge AI: `react`, `react-dom`, `framer-motion`, `lucide-react`, `@huggingface/transformers`, `vite`
  - Backend: `express`, `cors`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `@supabase/supabase-js`, `pg`, `node:sqlite`, `zod`, `imapflow`, `mailparser`
- **Mô hình & Công cụ AI sử dụng:**
  - Edge AI On-Device Embedding: `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (ONNX q8, WebGPU/WASM via `@huggingface/transformers` v3) chạy trên Web Worker trình duyệt cho Local Vector RAG, Ẩn danh PII & Radar chống lừa đảo.
  - Cloud AI Reasoning Engine: Google Gemini API (`@google/genai`, model `gemini-2.5-flash`) cho đa ý định, thị giác máy tính (ảnh biên lai) và tổng hợp bản tin sáng.
  - Hỗ trợ phát triển: Công cụ trợ lý lập trình AI trong IDE kèm kiểm thử tự động `node:test`, `impeccable` và Playwright E2E.
- **Tuân thủ dữ liệu:** 100% dữ liệu demo mặc định đều là dữ liệu tổng hợp (synthetic), không chứa thông tin cá nhân thật (PII), không lộ API key hay secret trong repository.
