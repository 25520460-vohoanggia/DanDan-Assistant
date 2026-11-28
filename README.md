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

## Nhật ký cập nhật dự án (Changelog)

- **Giai đoạn 1 (Hiện tại):**
  - Khởi tạo Backend API (`auth`, `schedules`, `timers`, `weather`, `calendar`, `widget-summary`).
  - Hỗ trợ song song **Supabase PostgreSQL** (`pg` + RLS + indexes) và **SQLite Local**.
  - Hoàn thiện **Web Dashboard** theo dõi trên máy tính (`web/`).
  - Hoàn thiện khung **Android App (Expo)** + **Native Kotlin Home Screen Widget** (`mobile/android-widget/`).
