# Life OS Assistant — Giai đoạn 1 (Android APK + Desktop Web Monitor)

Hệ thống trợ lý ảo cá nhân đồng bộ giữa **ứng dụng Android (APK)** và **trang Web theo dõi trên máy tính**, dùng chung **Backend API + Database**.

## Kiến trúc dự án

- `backend/` — Node.js + Express + `node:sqlite` (SQLite bền vững, dễ nâng cấp lên PostgreSQL/Supabase)
  - Tài khoản cá nhân & xác thực JWT (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`)
  - Lịch hẹn, nhắc nhở & endpoint cho Widget Android (`/api/schedules`, `/api/schedules/widget-summary`)
  - Bộ đếm giờ & hẹn giờ (`/api/timers`)
  - Thời tiết trực tiếp từ Open-Meteo + gợi ý hoạt động (`/api/weather`)
  - Đồng bộ Google Calendar OAuth 2.0 & chuẩn `.ics` (`/api/calendar/...`)
- `web/` — React + Vite Dashboard theo dõi trên máy tính (Tổng quan, Lịch hẹn, Hẹn giờ, Google Calendar, Xem trước Widget APK)
- `mobile/` — React Native (Expo) App Android + Native Kotlin Home Screen Widget (`android-widget/`)

---

## 1. Chạy Backend & Web trên máy tính

### Bước 1: Cấu hình Backend
```bash
cd backend
cp .env.example .env
npm install
npm start
```
Backend chạy mặc định tại `http://localhost:4000`.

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

## 2. Build file APK cho điện thoại Android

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

### Kết nối APK trên điện thoại thật với Backend chạy trên máy tính
1. Đảm bảo điện thoại và máy tính dùng **cùng mạng Wi-Fi**.
2. Xem IP LAN của máy tính (vd: `192.168.1.15`).
3. Trên màn hình Đăng nhập hoặc tab **Cài đặt** của App APK, đổi địa chỉ Backend Server thành `http://192.168.1.15:4000`.

---

## 3. Cấu hình đồng bộ Google Calendar 2 chiều (Tùy chọn)
1. Vào Google Cloud Console → Tạo OAuth 2.0 Client ID (Web application).
2. Bật **Google Calendar API**.
3. Thêm Authorized Redirect URI: `http://localhost:4000/api/calendar/google/callback`.
4. Điền `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` vào `backend/.env`.
5. Nếu chưa muốn cấu hình OAuth, bạn vẫn có thể **Xuất / Nhập file `.ics`** trực tiếp trong mục Google Calendar trên Web.
