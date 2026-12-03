<div align="center">

<h1>DanDan — Trợ lý Cá nhân AI Toàn diện</h1>

<p>
  <strong>Human Centered. AI Powered · Hybrid Edge + Cloud AI Personal Operating System</strong><br/>
  Đội <strong>NoPainNoGain</strong> · <strong>MoMo Tech Contest 2026</strong>
</p>

<p>
  <a href="https://troly-canhan-ai.vercel.app">
    <img src="https://img.shields.io/badge/Live_Demo-troly--canhan--ai.vercel.app-10B981?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
  <a href="https://github.com/25520460-vohoanggia/troly_canhan_AI/releases/tag/v2.0.0">
    <img src="https://img.shields.io/badge/Release-v2.0.0-4F46E5?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Release v2.0.0" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-18181B?style=for-the-badge" alt="License MIT" />
  </a>
  <img src="https://img.shields.io/badge/MoMo_Tech_Contest-2026-A50064?style=for-the-badge" alt="MoMo Tech Contest 2026" />
</p>

<p>
  <img src="https://img.shields.io/badge/React_18_+_Vite_6-18181B?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18 + Vite 6" />
  <img src="https://img.shields.io/badge/Supabase_PostgreSQL-0F766E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase PostgreSQL" />
  <img src="https://img.shields.io/badge/Gemini_2.5_Flash-4F46E5?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini 2.5 Flash" />
  <img src="https://img.shields.io/badge/ONNX_Edge_AI-WebGPU_%2F_WASM-312E81?style=flat-square" alt="ONNX Edge AI" />
</p>

<p>
  <a href="#dùng-thử-trực-tuyến">🌐 Dùng thử trực tuyến</a> ·
  <a href="#điểm-nổi-bật">✨ Điểm nổi bật</a> ·
  <a href="#kiến-trúc-hybrid-ai">🏗️ Kiến trúc Hybrid AI</a> ·
  <a href="#cài-đặt">🚀 Cài đặt</a> ·
  <a href="#khai-báo-cuộc-thi">📋 Khai báo Cuộc thi</a> ·
  <a href="#releases">📦 Releases</a>
</p>

</div>

---

**DanDan** là hệ điều hành trợ lý cá nhân lai (**Hybrid Edge + Cloud AI**) giúp quản lý **Lịch trình & Tập trung**, **Bản tin sáng Công nghệ & Chứng khoán**, **Tài chính cá nhân & Khiên chống lừa đảo**, **Email Autopilot**, và **Kho ghi chú ngữ nghĩa**. Điểm khác biệt cốt lõi của DanDan là vận hành **mô hình nhúng đa ngữ ONNX trực tiếp trong trình duyệt** (Web Worker WebGPU/WASM) để **ẩn danh dữ liệu nhạy cảm (PII)**, **tìm kiếm vector cục bộ (Local RAG)**, và **phát hiện lừa đảo Việt Nam tại máy (`<30ms`, `0 bytes` gửi lên Cloud)** trước khi phối hợp với **Gemini 2.5 Flash**.

---

## Dùng thử trực tuyến

> **Live Production URL:** [**https://troly-canhan-ai.vercel.app**](https://troly-canhan-ai.vercel.app)

### Kịch bản trải nghiệm nhanh 3 phút cho Giám khảo

1. **Vào Workspace tức thì (0 bước đăng ký):** Mở [https://troly-canhan-ai.vercel.app](https://troly-canhan-ai.vercel.app) và bấm **"Trải nghiệm ngay"** để kích hoạt phiên khách mời với đầy đủ dữ liệu mẫu tổng hợp trên `Hôm nay`.
2. **Triệu hồi DanDan 3D Orb (`Ctrl+K`):** Nhấn `Ctrl+K` hoặc bấm **"Hỏi DanDan"** trên thanh công cụ để mở giao diện WebGL Orb:
   - Hỏi *"Bạn là ai? DanDan làm được những gì?"* để kiểm tra phản hồi điều phối tự nhiên, ngắn gọn.
   - Thử *"Viết code Python sắp xếp mảng"* để kiểm chứng **Domain Guardrail** giữ trợ lý đúng phạm vi cá nhân.
   - Nhập câu có mã OTP / CCCD để thấy lớp **On-Device PII Redaction** tự động ẩn danh trước khi gửi lên Cloud.
3. **Chạy trọn bộ luồng bằng "Kịch bản mẫu":** Mở biểu tượng **Kịch bản mẫu** (`PlayCircle` trên header) để test nhanh:
   - **Phát hiện trùng lịch & Đề xuất đổi giờ** (`14:30 ngày mai` trùng *Họp cố vấn đồ án* -> **Đổi sang 09:00 – 10:00** -> **Xác nhận & Lưu**).
   - **Hỏi ghi chú bằng Local Vector RAG** ở mục `Hộp thư & Ghi chú`.
   - **Quét tin nhắn giả mạo MoMo / VNeID tại máy** trong `Tài chính -> Khiên chống lừa đảo`.
   - **Email Autopilot** gom nhóm 4 loại email và đồng bộ 1 chạm (**Xử lý tất cả**).
   - Dùng **"Khôi phục dữ liệu mẫu"** trong menu **Kịch bản mẫu** bất cứ lúc nào để đưa workspace về trạng thái ban đầu.

---

## Giao diện Sản phẩm

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/01-today-hub.png" alt="DanDan Today Hub — Giao diện Sứ" />
      <br /><sub><strong>1. Today Hub (Sứ)</strong> — Tóm tắt ngày, lịch ưu tiên, KPI ví và rà soát xung đột</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/02-dandan-3d-orb.png" alt="DanDan 3D Crystal-Liquid WebGL Orb" />
      <br /><sub><strong>2. DanDan 3D Orb (Ctrl+K)</strong> — Shader GLSL ES 1.0 thuần kết hợp PII Guard</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/03-morning-brief.png" alt="Bản tin sáng và âm thanh tiếng Việt" />
      <br /><sub><strong>3. Bản tin sáng</strong> — Tóm tắt Tech & Chứng khoán, đọc giọng Việt & Watchlist</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/04-email-autopilot.png" alt="Email Autopilot & Hộp thư thông minh" />
      <br /><sub><strong>4. Email Autopilot</strong> — Phân loại Lịch hẹn / Hóa đơn / Giả mạo & xử lý 1 chạm</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/05-finance-scam-shield.png" alt="Tài chính & Khiên chống lừa đảo tại máy" />
      <br /><sub><strong>5. Khiên chống lừa đảo</strong> — Soi link độc hại & 12 kịch bản lừa đảo dưới 30ms tại máy</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/06-mobile-responsive.png" alt="Giao diện Mobile 390x844 chuẩn 0px tràn ngang" />
      <br /><sub><strong>6. Mobile Responsive (390×844)</strong> — Bottom dock 5 nút gọn gàng, 0px tràn ngang</sub>
    </td>
  </tr>
</table>

---

## Điểm nổi bật

### Giá trị xuyên suốt 3 trụ cột Cuộc thi

| Trụ cột | Năng lực triển khai thực tế trong DanDan |
|---|---|
| **Trợ lý AI (AI Assistant)** | Điều phối đa ý định bằng **Gemini 2.5 Flash** (lịch trình, nhắc hẹn, chi tiêu, ghi chú, thị giác biên lai), phát hiện trùng khung giờ, **Human-in-the-Loop** xác nhận trước khi ghi DB, **Bản tin sáng** (RSS + đọc tiếng Việt) và **Email Autopilot** đồng bộ hàng loạt. |
| **An ninh mạng & Quyền riêng tư (Cybersecurity & Privacy)** | **On-Device PII Redaction Shield** (`redactPiiLocally`) tự che giấu CCCD 12 số, mã OTP, số tài khoản/thẻ và mật khẩu ngay tại trình duyệt (`[REDACTED_*]`) trước khi gọi `/api/ai/command`; **Local Vector RAG** tìm kiếm ghi chú/email/lịch ngay trên thiết bị; **Row Level Security (RLS)** trên Supabase PostgreSQL. |
| **Chống lừa đảo (Anti-Scam)** | **On-Device Vietnamese Scam Radar** (`analyzeScamOnDevice`) chạy vector similarity + phân tích URL tại máy trong `<30ms` (`0 bytes` gửi lên Cloud) cho **12 nhóm kịch bản lừa đảo Việt Nam** (giả mạo MoMo khóa ví, VCB/MB xác thực sinh trắc học, VNeID cài `.apk`, tên miền `.xyz`/`.top`/homoglyph) kèm tự động cách ly email giả mạo. |

### 6 Phân khu & Chế tác Production

- **6 phân khu tối giản (`web/src/components/`):**
  1. `Hôm nay` (`TodayHub.jsx`): Tóm tắt thông minh, lối tắt nhanh, rà soát xung đột, KPI dòng tiền (`Số dư ròng = Thu nhập - Chi tiêu`, `Ngân sách tuần`).
  2. `Bản tin sáng` (`MorningBriefView.jsx`): Executive Digest 3 ý chính, phát âm thanh tiếng Việt (`window.speechSynthesis`), Watchlist 6 chủ đề (`VN-Index`, `FPT`, `VCB`, `AI & Bán dẫn`, `Fintech & MoMo`, `Vàng & Tỷ giá`), lưu ghi chú / đặt lịch 1 chạm.
  3. `DanDan` (`AiOrb.jsx`, `AiCommandOverlay.jsx`, `AssistantStudio.jsx`): **3D Crystal-Liquid WebGL Orb** (custom GLSL ES 1.0 shader, không phụ thuộc thư viện 3D nặng) + chat toàn màn hình kèm PII Guard và Local RAG chips.
  4. `Lịch & Tập trung` (`ScheduleFocusView.jsx`): CRUD lịch trình `<16ms` Optimistic UI, đếm ngược Pomodoro (`FocusSection.jsx`), xuất `.ics` & kết nối Google Calendar OAuth 2.0.
  5. `Tài chính` (`FinanceView.jsx`, `ScamShieldPanel.jsx`): Theo dõi đa ví (`MoMo`, `VCB`, `MB`), bóc tách SMS biến động số dư (`parseBankingNotification`), chuyển tab mượt sang **Khiên chống lừa đảo**.
  6. `Hộp thư & Ghi chú` (`InboxNotesView.jsx`, `EmailTriageSection.jsx`): Kho ghi chú ngữ nghĩa Local Vector RAG + Email Autopilot (hỗ trợ IMAP thực và hộp thư mẫu chuẩn hóa 4 nhóm).
- **Hiệu năng & Cảm giác chạm:** Bootstrap 1 lần qua `GET /api/workspace/bootstrap`, `<16ms` Optimistic UI (`WorkspaceContext.jsx`), 2 giao diện sáng tinh gọn (**Sứ** mặc định & **Phấn**), và 12 hiệu ứng âm thanh vật lý Web Audio API (`soundEngine.js`).
- **PWA Độc lập (Android & iOS Standalone):** Bộ nhận diện vector riêng (`web/public/icons/dandan-icon.svg`, maskable 512px, `apple-touch-icon.png` 180px), `manifest.webmanifest` với 3 lối tắt nhanh, và `sw.js` cache giao diện shell đồng thời bỏ qua hoàn toàn `/api/*` (`NetworkOnly`) cùng hướng dẫn cài đặt gọn nhẹ `PwaInstallSheet.jsx`.

---

## Kiến trúc Hybrid AI

DanDan kết hợp **Edge AI tại trình duyệt** (`@huggingface/transformers` với `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, lượng tử hóa `q8`, 384 chiều chạy trong `web/src/workers/edgeAi.worker.js` theo thứ tự ưu tiên **WebGPU -> WASM -> Edge Heuristic Fallback**) cùng **Vercel Serverless Express API (`sin1`)**, **Supabase PostgreSQL**, và **Google Gemini 2.5 Flash**:

```mermaid
flowchart LR
  subgraph Client["Trình duyệt người dùng (React 18 + Vite 6)"]
    UI["Workspace UI & 6 Modules<br/>(<16ms Optimistic UI · Sứ / Phấn)"]
    Orb["DanDan 3D Orb & Sound<br/>(GLSL ES 1.0 + Web Audio)"]
    Worker["Edge AI Web Worker<br/>(ONNX q8 · WebGPU / WASM)"]
    Guard["PII Redaction & Scam Radar<br/>(<30ms · 0 bytes trước Cloud)"]
    UI --> Orb
    UI --> Worker
    UI --> Guard
  end

  subgraph Cloud["Vercel Serverless (Region sin1)"]
    API["Express API Gateway<br/>(/api/workspace/bootstrap · JWT · Rate Limit)"]
    Agent["Agentic AI Service<br/>(Multi-Intent + HITL + Domain Guardrail)"]
    API --> Agent
  end

  subgraph Data["Lưu trữ & Mô hình đám mây"]
    DB["Supabase PostgreSQL + RLS<br/>(Auth · Data API · node:sqlite test)"]
    Gemini["Google Gemini 2.5 Flash<br/>(Reasoning & Vision Receipt)"]
  end

  Guard -- "Văn bản đã ẩn danh PII" --> API
  UI -- "CRUD & Bootstrap" --> API
  API --> DB
  Agent --> Gemini
```

---

## Cài đặt

### Cấu trúc Dự án

```text
troly_canhan_AI/
├── api/
│   └── index.js                       # Vercel Serverless entrypoint bọc Express app
├── backend/
│   ├── src/
│   │   ├── routes/                    # auth, workspace, ai, brief, schedules, finance, emails, notes, timers, calendar, demo
│   │   ├── services/                  # aiAgentService, morningBriefService, emailTriageService, financeService, demoSeedService
│   │   ├── app.js                     # Express app, CORS, rate limit, cold-start DB init
│   │   ├── db.js                      # Dual adapter: PostgreSQL / Supabase Data API / node:sqlite (dev & test)
│   │   └── store.js                   # Store CRUD & data mapping
│   ├── tests/api.test.js              # 18 automated backend, AI guardrail & SQLite store tests
│   ├── supabase_migration_production.sql
│   ├── supabase_schema.sql
│   ├── verify_tables_and_rls.sql
│   └── .env.example                   # Mẫu biến môi trường (không chứa secret thật)
├── web/
│   ├── src/
│   │   ├── workers/edgeAi.worker.js   # Web Worker chạy ONNX embeddings (WebGPU / WASM)
│   │   ├── services/                  # edgeAiEngine.js (Local RAG, PII, Scam) & edgeAiHeuristics.js
│   │   ├── components/                # TodayHub, MorningBriefView, AiOrb, AiCommandOverlay, FinanceView, ScamShieldPanel, InboxNotesView...
│   │   ├── context/WorkspaceContext.jsx
│   │   └── lib/soundEngine.js         # 12-cue Web Audio synthesizer
│   └── vite.config.js
├── docs/screenshots/                  # 6 ảnh giao diện sản phẩm thực tế
├── scripts/check-supabase-env.mjs     # Kiểm tra biến môi trường Supabase trước khi chạy
├── mobile/                            # Mã nguồn ứng dụng di động nền có sẵn (giữ nguyên)
├── package.json
└── vercel.json                        # Cấu hình deploy Vercel (region sin1, maxDuration 60s)
```

### Chạy Local (Node.js `>= 20.0.0`)

1. **Cài đặt dependencies:**
   ```bash
   npm install
   ```

2. **Tạo file biến môi trường:**
   Sao chép [`backend/.env.example`](backend/.env.example) thành `.env` (hoặc `backend/.env`) và điền giá trị phù hợp. Để chạy offline nhanh hoàn toàn không cần database ngoài, đặt `USE_LOCAL_SQLITE=true`:
   ```bash
   cp backend/.env.example backend/.env
   ```

3. **Kiểm thử, Build & Chạy phát triển:**
   ```bash
   npm test        # Chạy 18 test API, Domain Guardrail & SQLite store (node --test)
   npm run build   # Build frontend Vite production (web/ -> dist/)
   npm run dev     # Khởi chạy Express API + Vite Web tại http://localhost:4000
   ```

### Triển khai Production (Supabase PostgreSQL + Vercel)

1. **Khởi tạo Supabase:** Mở **SQL Editor** trong project [Supabase](https://supabase.com/), chạy [`backend/supabase_migration_production.sql`](backend/supabase_migration_production.sql) (hoặc [`backend/supabase_schema.sql`](backend/supabase_schema.sql) nếu tạo mới từ đầu), sau đó chạy [`backend/verify_tables_and_rls.sql`](backend/verify_tables_and_rls.sql) để kiểm tra bảng và **Row Level Security (RLS)**.
2. **Deploy Vercel:** Import repo lên Vercel (`vercel.json` đã cấu hình sẵn `region: ["sin1"]`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`) và khai báo các biến môi trường sau:

| Biến môi trường | Bắt buộc | Vai trò |
|---|---|---|
| `JWT_SECRET` | **Bắt buộc** | Chuỗi bí mật ký JWT (tối thiểu 32 ký tự ngẫu nhiên) |
| `MAIL_ENCRYPTION_KEY` | Khuyên dùng | Khóa mã hóa thông tin kết nối IMAP (tối thiểu 32 ký tự) |
| `SUPABASE_URL` | Có (hoặc `DATABASE_URL`) | URL project Supabase (`https://<project-id>.supabase.co`) |
| `SUPABASE_ANON_KEY` / `SUPABASE_PUBLISHABLE_KEY` | Có (khi dùng Supabase API) | Khóa công khai Supabase (được bảo vệ bởi RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Khuyên dùng | Dùng server-side cho luồng khách mời & đặt lại dữ liệu mẫu |
| `DATABASE_URL` | Tuỳ chọn | Chuỗi kết nối PostgreSQL trực tiếp (khi không qua Data API) |
| `USE_LOCAL_SQLITE` | `false` trên Vercel | Đặt `true` chỉ khi dev offline hoặc chạy test cục bộ |
| `GEMINI_API_KEY` | Khuyên dùng | API key Google Gemini (`gemini-2.5-flash` & Vision biên lai) |
| `GEMINI_MODEL_ID` | Tuỳ chọn | Mặc định `gemini-2.5-flash` |
| `DISABLE_BACKGROUND_JOBS` | `true` trên Vercel | Tắt `setInterval` chạy nền trong môi trường serverless |
| `GUEST_DEMO_EMAIL` / `GUEST_DEMO_PASSWORD` | Tuỳ chọn | Thông tin tài khoản dùng thử 1 chạm (dữ liệu tổng hợp) |

> **Lưu ý bảo mật:** Toàn bộ file `.env`, `.env.*` (ngoại trừ [`backend/.env.example`](backend/.env.example)), `*.db`, `data/`, và khóa cá nhân đều nằm trong `.gitignore`. Không bao giờ commit bí mật thật vào mã nguồn công khai.

---

## Khai báo Cuộc thi

Thông tin minh bạch phục vụ thẩm định **MoMo Tech Contest 2026** (Đội **NoPainNoGain**):

### 1. Tài sản có sẵn (Pre-existing Assets)

- **Codebase nền tảng ban đầu của đội NoPainNoGain (`troly_canhan_AI`):** Khung ứng dụng quản lý cá nhân cơ bản gồm Auth JWT, CRUD Lịch/Timer, Tài chính cơ bản, Đồng bộ Google Calendar / IMAP, và thư mục `mobile/` ban đầu (không chỉnh sửa `mobile/` trong phạm vi web OS v2.0.0).
- **Thành phần xây dựng & nâng cấp mới cho v2.0.0:** Toàn bộ kiến trúc **Hybrid Edge + Cloud AI** (`edgeAi.worker.js`, `edgeAiEngine.js`, `edgeAiHeuristics.js`, `EdgeAiStatusPill.jsx`), **On-Device PII Redaction**, **On-Device Vietnamese Scam Radar**, **Bản tin sáng** (`MorningBriefView.jsx`, `/api/brief/*`), **Email Autopilot** (`EmailTriageSection.jsx`, `/api/emails/autopilot-sync`), **Khiên chống lừa đảo** (`ScamShieldPanel.jsx`), **3D Crystal-Liquid WebGL Orb** (`AiOrb.jsx`), **Apple-style Web Audio Sound Engine** (`soundEngine.js`), `<16ms` Optimistic UI (`WorkspaceContext.jsx`), hệ thống **2 theme sáng (`Sứ` & `Phấn`)**, và schema **Supabase PostgreSQL + RLS**.

### 2. Thư viện Mã nguồn mở (Open-Source Libraries)

Danh sách trích xuất trực tiếp từ [`package.json`](package.json):

| Thư viện | Phiên bản | Vai trò | Giấy phép |
|---|---|---|---|
| `react` / `react-dom` | `^18.3.1` | Giao diện web UI & React Context | `MIT` |
| `vite` | `^6.0.5` | Bundler, dev server & ES Worker bundling | `MIT` |
| `@vitejs/plugin-react` | `^4.3.4` | Plugin Fast Refresh & JSX cho Vite | `MIT` |
| `framer-motion` | `^11.18.2` | Chuyển động vật lý spring & layout transitions | `MIT` |
| `lucide-react` | `^0.469.0` | Bộ biểu tượng SVG vector sắc nét | `ISC` |
| `@huggingface/transformers` | `^4.3.2` | ONNX Runtime in-browser (WebGPU / WASM) cho Edge AI | `Apache-2.0` |
| `@google/genai` | `^3.6.1` | SDK chính thức gọi Google Gemini 2.5 Flash | `Apache-2.0` |
| `express` | `^4.21.2` | HTTP API server & Vercel Serverless adapter | `MIT` |
| `@supabase/supabase-js` | `^2.119.2` | Supabase Auth & PostgREST Data API client | `MIT` |
| `pg` | `^8.13.1` | PostgreSQL pool driver cho Supabase Session Pooler | `MIT` |
| `node:sqlite` | Node `>=20` built-in | Cơ sở dữ liệu SQLite cục bộ khi dev/test offline | Node.js License (`MIT`) |
| `zod` | `^4.6.7` | Kiểm định schema dữ liệu và đầu ra Agent có cấu trúc | `MIT` |
| `jsonwebtoken` | `^9.0.2` | Xác thực phiên người dùng JWT | `MIT` |
| `bcryptjs` | `^2.4.3` | Băm mật khẩu an toàn phía backend | `MIT` |
| `cors` | `^2.8.5` | Cấu hình Cross-Origin Resource Sharing | `MIT` |
| `dotenv` | `^16.4.7` | Nạp biến môi trường cục bộ | `BSD-2-Clause` |
| `imapflow` | `^2.12.2` | Kết nối hộp thư IMAP bảo mật | `MIT` |
| `mailparser` | `^3.15.0` | Phân tích nội dung và tiêu đề email MIME | `MIT` |

### 3. Công cụ & Mô hình AI đã sử dụng

- **Mô hình Cloud AI:** Google Gemini API (`@google/genai`, mặc định `gemini-2.5-flash`) dùng cho điều phối đa ý định, trích xuất biên lai bằng thị giác máy tính và tóm tắt bản tin sáng.
- **Mô hình Edge AI tại trình duyệt:** [`Xenova/paraphrase-multilingual-MiniLM-L12-v2`](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2) (ONNX lượng tử hóa `q8`, 384 chiều, nạp lười trong Web Worker qua WebGPU/WASM) phục vụ **Local Semantic RAG** và đối chiếu **12 nhóm kịch bản lừa đảo**.
- **Trợ lý AI hỗ trợ phát triển:** Công cụ lập trình AI trong IDE được nhóm **NoPainNoGain** sử dụng để tái cấu trúc hiệu năng, viết test tự động (`node --test`) và kiểm định UI tự động (Playwright, `impeccable`).

### 4. Dữ liệu tổng hợp & Quyền riêng tư

- 100% dữ liệu khởi tạo mặc định (tài khoản khách `guest.demo@lifeos.local`, lịch trình, email `.demo.local`, giao dịch mẫu, ghi chú hóa đơn điện `P302`, tin nhắn kiểm thử lừa đảo) đều là **dữ liệu tổng hợp (synthetic data)** do nhóm biên soạn phục vụ demo.
- Không chứa thông tin định danh cá nhân (PII) thật; mọi dữ liệu nhạy cảm nhập trong chat hoặc khung quét lừa đảo đều được **ẩn danh ngay trên trình duyệt** trước khi gửi yêu cầu lên Cloud AI.

---

## Releases

- **Phiên bản hiện tại:** [`v2.0.0`](https://github.com/25520460-vohoanggia/troly_canhan_AI/releases/tag/v2.0.0) — xem chi tiết thay đổi tại [`CHANGELOG.md`](CHANGELOG.md) và [`RELEASE_NOTES_v2.0.0.md`](RELEASE_NOTES_v2.0.0.md).

---

<div align="center">

Phát triển bởi đội <strong>NoPainNoGain</strong> cho <strong>MoMo Tech Contest 2026</strong> · Phát hành theo giấy phép <a href="./LICENSE"><strong>MIT License</strong></a>

</div>
