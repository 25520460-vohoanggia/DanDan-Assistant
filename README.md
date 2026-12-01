# DanDan — Trợ lý cá nhân thông minh | Đội NoPainNoGain (MoMo Tech Contest 2026)

> **Track:** Personal AI Assistant (*Imagine the Future Workspace — Human Centered. AI Powered*)  
> **Đội thi:** **NoPainNoGain** · **Web Workspace + Cloud Serverless API** · Triển khai online trên Vercel + Supabase PostgreSQL (`@supabase/supabase-js` & `pg`, kèm `node:sqlite` cho kiểm thử cục bộ).

**DanDan** là trợ lý điều hành cá nhân do đội **NoPainNoGain** phát triển, giúp sắp xếp **lịch hẹn, ghi chú cá nhân, email và kiểm soát dòng tiền** bằng tiếng Việt tự nhiên hoặc ảnh chụp biên lai. Điểm cốt lõi của DanDan là mô hình **Agentic AI có kiểm soát (Human-in-the-Loop)**: mọi câu lệnh đều được đối chiếu dữ liệu thật trên máy chủ để **phát hiện trùng lịch, gợi ý khung giờ trống, cảnh báo giao dịch bất thường và giữ ranh giới phạm vi an toàn (Domain Guardrail)** trước khi người dùng xác nhận lưu.

---

## Kiến trúc hệ thống & Điểm nhấn kỹ thuật

- **Agentic Multi-Intent Engine & Nhân cách DanDan (`backend/src/services/aiAgentService.js`):**
  - Nhận đầu vào văn bản đa nhiệm hoặc ảnh hóa đơn/lịch viết tay (`@google/genai` — `gemini-2.5-flash`), kèm bộ phân tích cấu trúc tiếng Việt dự phòng hoạt động tức thì khi thiếu hoặc chạm hạn mức API.
  - Tách 1 câu lệnh thành nhiều thẻ đề xuất chỉnh sửa được trực tiếp (`create_schedule`, `create_note`, `log_finance`, `start_focus`).
  - **Server-Side Safety Enrichment & Identity Guardrail:**
    - `detectScheduleConflict`: đối chiếu lịch hiện có và tự động đề xuất 2 khung giờ trống trên cùng ngày nếu trùng lịch.
    - `detectFinanceAnomaly`: gắn cờ giao dịch bất thường (trùng lặp trong 24h hoặc vượt ngưỡng ngân sách tuần).
    - `checkDomainGuardrail`: cho phép câu hỏi giới thiệu bản thân & năng lực DanDan (`IDENTITY_HELP`: *"Bạn là ai?"*, *"DanDan làm được những gì?"*), đồng thời từ chối lịch sự yêu cầu lạc đề (viết code, giải toán, làm thơ) hoặc dấu hiệu prompt injection (`OUT_OF_SCOPE` / `PROMPT_INJECTION`).
- **Kho Ghi chú Cá nhân & Hỏi đáp Ngữ cảnh (`/api/notes`, `/api/notes/ask`):**
  - Lưu trữ hạn chót, thông tin Wi-Fi/phòng trọ, ghi chú cuộc họp và hỗ trợ **Hỏi DanDan từ ghi chú của bạn** có trích nguồn khớp.
- **Không gian Làm việc 5 Phân khu + 3D Liquid Orb (`web/src/`):**
  1. `Hôm nay`: **Bản tin từ DanDan** đầu ngày, rà soát xung đột, 4 KPI thời gian thực (`Ngân sách tuần`, `Số dư ròng = Thu - Chi`, `Năng lượng`, `Lịch hôm nay`) và thời tiết.
  2. `DanDan`: Khung chat toàn màn hình + **3D WebGL Liquid Orb** (`Ctrl+K` / nút **Hỏi DanDan**) với trạng thái phản hồi theo thời gian thực, thẻ đề xuất chỉnh sửa trực tiếp, `toolTrace` và đổi giờ trùng 1 chạm.
  3. `Lịch & Tập trung`: Ma trận Eisenhower, phát hiện trùng lịch trực quan, đồng bộ `.ics` / Google Calendar và Pomodoro.
  4. `Tài chính`: Đa ví (MoMo, ZaloPay, VCB, MB, TCB...), thanh tiến độ ngân sách tuần, biểu đồ phân nhóm, quét SMS biến động số dư.
  5. `Ghi chú & Thư`: Thẻ ghi chú xếp chồng 3D + Hỏi DanDan từ ghi chú + phân loại email trích xuất lịch hẹn.
- **Trải nghiệm Giám khảo 0 rào cản (`/api/auth/guest` & `/api/demo/reset`):**
  - Nút **Trải nghiệm ngay (Không cần đăng ký)** tự cấp JWT/session và nạp dữ liệu mẫu tổng hợp an toàn, kèm ngăn kéo **Kịch bản mẫu** và nút **Khôi phục dữ liệu mẫu**.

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

- **Nguồn gốc mã nguồn:** Phát triển nâng cấp từ codebase nền ban đầu của nhóm **NoPainNoGain** (`troly_canhan_AI`) gồm khung backend Auth/Schedules/Timers/Weather/Finance/Emails/Android (`mobile/`). Toàn bộ kiến trúc nhân cách & Agentic Engine **DanDan** (`aiAgentService.js`, `/api/ai/*`), Kho ghi chú cá nhân (`/api/notes/*`), tích hợp bảng Supabase mới + RLS (`finance_transactions`, `health_logs`, `personal_notes`), cơ chế Guest Workspace + Reset Demo, bảo mật Serverless/Rate-Limit và giao diện Web 5 phân khu + 3D WebGL Liquid Orb (`Be Vietnam Pro` + `Lora` + `JetBrains Mono`) được xây dựng và tinh chỉnh mới cho cuộc thi.
- **Thư viện mã nguồn mở chính:**
  - Frontend: `react`, `react-dom`, `framer-motion`, `lucide-react`, `vite`
  - Backend: `express`, `cors`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `@supabase/supabase-js`, `pg`, `node:sqlite`, `zod`, `imapflow`, `mailparser`
- **Mô hình & Công cụ AI sử dụng:**
  - Runtime AI Engine: Google Gemini API (`@google/genai`, model `gemini-2.5-flash`) cho đa ý định, thị giác máy tính (ảnh biên lai) và tổng hợp bản tin DanDan.
  - Hỗ trợ phát triển: Công cụ trợ lý lập trình AI trong IDE kèm kiểm thử tự động `node:test` và Playwright.
- **Tuân thủ dữ liệu:** 100% dữ liệu demo mặc định đều là dữ liệu tổng hợp (synthetic), không chứa thông tin cá nhân thật (PII), không lộ API key hay secret trong repository.
