# Life OS Assistant — Trợ lý ảo cá nhân (Android APK + Web Monitor)

Hệ thống trợ lý ảo cá nhân đồng bộ giữa **ứng dụng Android (APK)** và **trang Web theo dõi trên máy tính**, dùng chung **Backend API** (hỗ trợ cả **Supabase PostgreSQL Cloud** lẫn **SQLite Local**).

---

## Tổng quan thư mục

- `backend/` — Node.js + Express + PostgreSQL (`pg`) / SQLite (`node:sqlite`)
  - Tài khoản cá nhân & xác thực JWT (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`)
  - Lịch hẹn, nhắc nhở & endpoint cho Widget Android (`/api/schedules`, `/api/schedules/widget-summary`)
  - Bộ đếm giờ & hẹn giờ (`/api/timers`)
  - Thời tiết trực tiếp từ Open-Meteo + gợi ý hoạt động (`/api/weather`)
  - Đồng bộ Google Calendar OAuth 2.0 & chuẩn `.ics` (`/api/calendar/...`)
- `web/` — React + Vite Dashboard theo dõi trên máy tính
- `mobile/` — React Native (Expo) App Android + Native Kotlin Home Screen Widget (`mobile/android-widget/`)

---

## Hướng dẫn cài đặt & chạy Local (trên máy tính Windows)

### 1. Yêu cầu môi trường
- **Node.js v22 trở lên** (bản hiện tại khuyến nghị v24/v26 để có sẵn `node:sqlite`)
- **Git**

Kiểm tra nhanh trong PowerShell:
```powershell
node -v
npm -v
git --version
```

### 2. Tải hoặc cập nhật code mới nhất từ GitHub
Nếu chưa clone:
```powershell
git clone https://github.com/25520460-vohoanggia/troly_canhan_AI.git
cd troly_canhan_AI
```

Nếu đã có thư mục trên máy và muốn lấy bản mới nhất:
```powershell
git pull origin main
```

### 3. Cài đặt thư viện (Backend & Web)
Chạy tại thư mục gốc dự án:
```powershell
npm --prefix backend install
npm --prefix web install
```

### 4. Cấu hình Database (Đã cài sẵn Supabase Cloud trên GitHub!)
Project trên GitHub đã cấu hình sẵn kết nối tới **Supabase (`troly-canhan-ai`)** bằng **Supabase Auth + Publishable Key + Row Level Security (RLS)** (an toàn công khai, **không cần nhập mật khẩu Database**!).

- **Mặc định (Chạy thẳng lên Supabase Cloud — khuyên dùng):**
  Không cần chỉnh gì thêm! Khi chạy `npm run dev`, hệ thống tự nối tới `https://kozcrlzkipndwdxffqpn.supabase.co` (`[db=supabase-api]`).
  > *Mẹo:* Khi tạo tài khoản mới trên Supabase, mặc định Supabase sẽ gửi email xác nhận. Nếu muốn đăng ký xong vào dùng ngay không cần bấm link email, hãy vào [Supabase Auth → Email Provider](https://supabase.com/dashboard/project/kozcrlzkipndwdxffqpn/auth/providers) và tắt mục **Confirm email**.

- **Nếu muốn chạy offline cục bộ (SQLite):**
  Đặt `USE_LOCAL_SQLITE=true` trong `backend/.env`.

- **Tùy chọn nâng cao (Kết nối trực tiếp PostgreSQL):**
  Nếu muốn dùng `DATABASE_URL`, lấy URI **Session pooler** tại nút **Connect** trên [Supabase Dashboard](https://supabase.com/dashboard/project/kozcrlzkipndwdxffqpn) và dán vào `DATABASE_URL=` trong `backend/.env`.

### 5. Khởi chạy Backend & Web Dashboard ở Local

#### Cách nhanh nhất (1 lệnh chạy cả Backend + Web cùng lúc):
Tại thư mục gốc dự án, chạy:
```powershell
npm run dev
```
Lệnh này tự động tạo `backend/.env` nếu chưa có, đồng thời bật cả **Backend (`:4000`)** và **Web (`:5173`)**.

#### Hoặc mở 2 cửa sổ PowerShell chạy riêng:

**Terminal 1 — Chạy Backend (`http://localhost:4000`):**
```powershell
npm run start:backend
```
*(Bắt buộc phải chạy Backend trước khi đăng nhập/đăng ký trên Web, nếu không Vite sẽ báo lỗi `ECONNREFUSED` ở `/api/auth/register`).*

Kiểm tra Backend đang chạy và đang dùng DB nào bằng cách mở trình duyệt vào:
- `http://localhost:4000/api/health`
  - `"database": "postgres"` → đang nối **Supabase Cloud**
  - `"database": "sqlite"` → đang chạy **SQLite Local**

**Terminal 2 — Chạy Web Dashboard (`http://localhost:5173`):**
```powershell
npm run dev:web
```
Sau đó mở trình duyệt tại **`http://localhost:5173`** để đăng ký tài khoản, tạo lịch hẹn, hẹn giờ và theo dõi thời tiết.

### 6. Kiểm tra test & build ở Local
```powershell
# Chạy kiểm thử tự động Backend (4 test cases)
npm run test:backend

# Build thử bản production cho Web
npm run build:web
```

---

## Kết nối App Android APK với Backend đang chạy Local

1. Tìm IPv4 mạng Wi-Fi của máy tính bằng PowerShell:
   ```powershell
   ipconfig
   ```
   *(Ví dụ: `192.168.1.15`).*
2. Đảm bảo điện thoại Android và máy tính dùng **cùng mạng Wi-Fi**.
3. Trong App Android (màn hình **Đăng nhập** → mục *Cấu hình địa chỉ Backend Server* hoặc tab **Cài đặt**):
   - Điện thoại thật: nhập `http://192.168.1.15:4000` (thay bằng IP máy bạn)
   - Android Emulator: giữ mặc định `http://10.0.2.2:4000`

### Cách xuất file `.apk` cho điện thoại Android
- **Cách 1 — Build Cloud qua Expo EAS (không cần cài Android Studio):**
  ```powershell
  cd mobile
  npm install
  npx eas login
  npx eas build -p android --profile preview
  ```
- **Cách 2 — Build Local (cần Android Studio / Android SDK + JDK 17+):**
  ```powershell
  cd mobile
  npm install
  npx expo prebuild --platform android
  cd android
  .\gradlew assembleRelease
  ```
  File APK đầu ra nằm tại `mobile/android/app/build/outputs/apk/release/app-release.apk`.

---

## Cấu hình đồng bộ Google Calendar 2 chiều (Tùy chọn)

1. Vào Google Cloud Console → Tạo **OAuth 2.0 Client ID** (loại *Web application*) và bật **Google Calendar API**.
2. Thêm Authorized Redirect URI: `http://localhost:4000/api/calendar/google/callback`.
3. Điền `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` vào `backend/.env`.
4. Nếu chưa cấu hình OAuth, bạn vẫn có thể **Xuất / Nhập file `.ics`** trực tiếp trong tab **Google Calendar** trên Web Dashboard.

---

## Nhật ký cập nhật dự án (Changelog) & Lộ trình (Roadmap)

- **Giai đoạn 1:**
  - Khởi tạo Backend API (`auth`, `schedules`, `timers`, `weather`, `calendar`, `widget-summary`).
  - Hỗ trợ song song **Supabase PostgreSQL** (`pg` + RLS + indexes) và **SQLite Local**.
  - Hoàn thiện **Web Dashboard** theo dõi trên máy tính (`web/`).
  - Hoàn thiện khung **Android App (Expo)** + **Native Kotlin Home Screen Widget** (`mobile/android-widget/`).

- **Giai đoạn 2 (Hiện tại — AI News Digest & Email Triage hoàn chỉnh):**
  - **Tổng hợp & tóm tắt tin tức AI mỗi 4 giờ (`/api/news`):**
    - `GET /api/news` (`?category=&savedOnly=&q=`) — lấy danh sách bản tin kèm `aiHighlights`, tìm kiếm từ khóa và thống kê chu kỳ (`nextDigestAt`, `nextCleanupAt`).
    - `GET / PUT /api/news/preferences` — chọn chủ đề quan tâm (`tech`, `vietnam`, `business`, `world`, `science`, `health`, `sports`) và quản lý nguồn RSS tùy chỉnh của riêng từng người dùng.
    - `POST /api/news/refresh` — chạy tổng hợp RSS theo chủ đề/nguồn tùy chọn + tóm tắt AI ngay lập tức (có bộ tin dự phòng nếu offline).
    - `PATCH /api/news/:id/save` (`{ isSaved }`) — bật/tắt **Lưu 7 ngày**; tin chưa lưu tự xóa lúc `00:00` (`Asia/Ho_Chi_Minh`), tin đã lưu giữ 7 ngày.
    - `DELETE /api/news/:id` — xóa thủ công một bản tin.
    - `POST /api/news/cleanup` (`{ simulatePastIso? }`) — dọn các tin chưa lưu hết hạn 00:00 và tin đã lưu quá 7 ngày.
  - **Kết nối Email thật (IMAP) + Phân loại thông minh & Trích xuất Lịch hẹn (`/api/emails`):**
    - `GET /api/emails` (`?category=&proposalStatus=&priority=&archived=&q=`) — lọc theo danh mục (`Quan trọng`, `Công việc`, `Hóa đơn`, `Khuyến mãi`, `Khác`), mức ưu tiên, lưu trữ và tìm kiếm từ khóa.
    - `GET / PUT / DELETE /api/emails/settings` & `POST /api/emails/settings/test` — cấu hình & kiểm tra kết nối Gmail/Outlook/Yahoo/Custom IMAP theo từng tài khoản (mật khẩu ứng dụng được mã hóa **AES-256-GCM** trước khi lưu vào DB `user_preferences`).
    - `POST /api/emails/sync` — quét email thật qua `imapflow` + giải mã MIME tiếng Việt qua `mailparser` (hoặc dùng 4 email mẫu nếu chưa kết nối IMAP).
    - `PATCH /api/emails/:id/archive` & `DELETE /api/emails/:id` — lưu trữ / khôi phục / xóa email.
    - `POST /api/emails/ingest` — gửi email bất kỳ để AI phân loại và trích xuất thời gian lịch hẹn.
    - `POST /api/emails/:id/confirm-event` & `POST /api/emails/:id/dismiss-event` — xác nhận tạo lịch hẹn mới (`schedules`) hoặc bỏ qua đề xuất.
  - **Cập nhật Web Dashboard & Mobile App:**
    - Web (`web/`): nâng cấp `NewsDigestSection` (tìm kiếm, chọn chủ đề, thêm RSS tùy chỉnh) và `EmailTriageSection` (cài đặt kết nối Gmail/IMAP thật, lọc ưu tiên/lưu trữ, xóa email).
    - Mobile (`mobile/`): đồng bộ đầy đủ modal cấu hình **IMAP**, chọn **Chủ đề & RSS**, tìm kiếm, lưu trữ/xóa trên `NewsScreen` và `EmailScreen`.

---

## Cấu hình & Kiểm thử Giai đoạn 2 ở Local (Windows)

### 1. Biến môi trường mới trong `backend/.env` (tùy chọn)
Các biến dưới đây đều **tùy chọn** — hệ thống vẫn hoạt động đầy đủ với bộ tóm tắt/phân loại cục bộ và hộp thư mẫu nếu bạn để trống:
```env
GEMINI_API_KEY=
OPENAI_API_KEY=
NEWS_DIGEST_INTERVAL_HOURS=4
DISABLE_BACKGROUND_JOBS=false

# Tùy chọn nếu muốn kết nối hộp thư IMAP thật
IMAP_HOST=
IMAP_PORT=993
IMAP_USER=
IMAP_PASS=
```

### 2. Chạy kiểm thử tự động & build kiểm tra trên Windows
```powershell
# Chạy toàn bộ test Backend (bao gồm Stage 1 & Stage 2)
npm run test:backend

# Build kiểm tra Web Dashboard
npm run build:web

# Khởi động cả Backend (:4000) + Web (:5173)
npm run dev
```

### 3. Cách test nhanh các tính năng Giai đoạn 2
1. **Tin tức 4h & tự xóa lúc 00:00 / Lưu 7 ngày:**
   - Mở Web (`http://localhost:5173`) → tab **Tin tức AI** (hoặc tab **Tin tức** trên Mobile App).
   - Bấm **Cập nhật ngay** để gọi `POST /api/news/refresh` và xem tóm tắt + `aiHighlights`.
   - Bấm **Lưu 7 ngày** trên một tin quan trọng, sau đó kiểm tra bộ lọc **Đã lưu (7 ngày)** và thử nút **Dọn tin hết hạn**.
2. **Phân loại Email & Xác nhận thêm Lịch hẹn:**
   - Mở tab **Hộp thư AI** (Web) hoặc **Email** (Mobile).
   - Bấm **Quét Email** (`POST /api/emails/sync`) hoặc mở form **Thử Email** để dán nội dung tiếng Việt có ngày giờ (ví dụ: *"Họp dự án lúc 14:00 ngày mai"*).
   - Tại thẻ **Đề xuất lịch hẹn**, bấm **Xác nhận thêm lịch** → lịch hẹn mới sẽ xuất hiện ngay trong tab **Lịch hẹn** và đồng bộ xuống Android Widget.
3. **Chạy thử Mobile App trên Windows (Expo):**
   ```powershell
   cd mobile
   npm install
   npx expo start
   ```
   *(Lưu ý: Trên Android Emulator dùng `http://10.0.2.2:4000`; một số thông báo đẩy từ xa bị hạn chế trên Expo Go mới nhưng thông báo lịch cục bộ `expo-notifications` vẫn được xử lý an toàn).*

---

## Triển khai lên Vercel từ GitHub (Gộp Web + Backend API)

Dự án đã được cấu hình sẵn [`vercel.json`](./vercel.json) và [`api/index.js`](./api/index.js) để chạy đồng thời **Web Dashboard (`web/`)** và **Backend API (`/api/*`)** trên cùng một project Vercel (mặc định kết nối Supabase `supabase-api`):

1. Đăng nhập [Vercel](https://vercel.com), chọn **Add New… → Project** và import repo GitHub `troly_canhan_AI`.
2. Giữ nguyên **Root Directory** là `./` (thư mục gốc). Vercel sẽ tự đọc `vercel.json`:
   - `installCommand`: `npm install --prefix backend && npm install --prefix web`
   - `buildCommand`: `npm run build:web`
   - `outputDirectory`: `web/dist`
   - Rewrite `/api/(.*)` → `/api/index.js` (Express serverless handler).
3. *(Tùy chọn)* Trong **Settings → Environment Variables**, thêm nếu muốn dùng:
   - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (hoặc `DATABASE_URL` Postgres Session Pooler — nếu để trống hệ thống dùng sẵn cấu hình Supabase mặc định).
   - `GEMINI_API_KEY` hoặc `OPENAI_API_KEY` (nếu muốn tóm tắt AI bằng API ngoài; bỏ trống vẫn chạy miễn phí hoàn toàn bằng bộ tóm tắt/phân loại cục bộ).
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (`https://<domain-vercel>/api/calendar/google/callback`), `FRONTEND_URL` (`https://<domain-vercel>`).
4. Bấm **Deploy**.
   *(Lưu ý serverless: bộ lập lịch nền `setInterval` 4 giờ tự quét tin không chạy khi serverless ngủ; bạn có thể bấm nút **Cập nhật ngay** trên Web hoặc gọi `POST /api/news/refresh` từ cron ngoài nếu muốn).*
