# Life OS Assistant — Giai đoạn 1 (Android APK + Desktop Web Monitor)

Hệ thống trợ lý ảo cá nhân đồng bộ giữa **ứng dụng Android (APK)** và **trang Web theo dõi trên máy tính**, dùng chung **Backend API + Supabase PostgreSQL**.

## Kiến trúc dự án

- `backend/` — Node.js + Express + **Supabase PostgreSQL (`pg`)** (tự fallback về `node:sqlite` nếu chưa cấu hình `DATABASE_URL`)
  - Tài khoản cá nhân & xác thực JWT (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`)
  - Lịch hẹn, nhắc nhở & endpoint cho Widget Android (`/api/schedules`, `/api/schedules/widget-summary`)
  - Bộ đếm giờ & hẹn giờ (`/api/timers`)
  - Thời tiết trực tiếp từ Open-Meteo + gợi ý hoạt động (`/api/weather`)
  - Đồng bộ Google Calendar OAuth 2.0 & chuẩn `.ics` (`/api/calendar/...`)
- `web/` — React + Vite Dashboard theo dõi trên máy tính (Tổng quan, Lịch hẹn, Hẹn giờ, Google Calendar, Xem trước Widget APK)
- `mobile/` — React Native (Expo) App Android + Native Kotlin Home Screen Widget (`android-widget/`)

---

## 1. Kết nối Database với Supabase (Lưu trữ Cloud)

1. Tạo project mới trên [Supabase](https://supabase.com).
2. Vào **Connect** (hoặc **Project Settings → Database → Connection string → URI**) và chọn chế độ **Session pooler** (hoặc Direct URI nếu mạng hỗ trợ IPv6).
3. Dán chuỗi URI vào `DATABASE_URL` trong `backend/.env`:
   ```env
   DATABASE_URL=postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   ```
4. *(Tùy chọn)* Bạn có thể chạy file `backend/supabase_schema.sql` trong **Supabase SQL Editor**, hoặc chỉ cần chạy `npm start` — Backend sẽ tự động khởi tạo toàn bộ bảng (`users`, `schedules`, `timers`, `sync_logs`) lên Supabase.

---

## 2. Chạy Backend & Web trên máy tính

### Bước 1: Chạy Backend
```bash
cd backend
npm install
npm start
```
Backend chạy mặc định tại `http://localhost:4000` (kiểm tra `/api/health` sẽ thấy `"database": "postgres"` khi đã nối Supabase).

Chạy kiểm thử tự động Backend:
```bash
npm --prefix backend test
```

### Bước 2: Chạy Web Dashboard
```bash
cd web
npm install
npm run dev
```
Mở trình duyệt tại `http://localhost:5173`.

---

## 3. Build file APK cho điện thoại Android

Vì app có **Widget màn hình ngoài (Android Home Screen Widget)** viết bằng Kotlin (`mobile/android-widget/`), bạn có 2 cách xuất file `.apk`:

### Cách 1: Build APK trên Cloud bằng Expo EAS (Không cần cài Android Studio)
```bash
cd mobile
npm install
npx eas login
npx eas build -p android --profile preview
```
Sau khi build xong, Expo sẽ trả về link tải file `.apk` cài trực tiếp vào điện thoại Android.

### Cách 2: Build APK trực tiếp trên máy (Cần Android Studio / Android SDK + JDK 17)
```bash
cd mobile
npm install
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```
File APK xuất ra tại `mobile/android/app/build/outputs/apk/release/app-release.apk`.

### Kết nối APK trên điện thoại thật với Backend
1. Nếu chạy Backend trên máy tính: đảm bảo điện thoại và máy tính dùng **cùng mạng Wi-Fi**, xem IP LAN máy tính (vd `192.168.1.15`) rồi nhập `http://192.168.1.15:4000` trong màn hình Đăng nhập / Cài đặt của app APK.
2. Nếu đã deploy Backend lên Cloud (Render/Railway/VPS), nhập URL HTTPS của Backend vào app APK để dùng 24/7 ở mọi nơi.
