# Hướng dẫn Deploy Web + API Life OS lên AWS

Dự án sử dụng kiến trúc **Node.js 22+ Express + Vite React SPA** (`dist/`), có tích hợp sẵn Supabase Cloud (hoặc AWS RDS PostgreSQL) và endpoint kiểm tra sức khỏe `/api/health`.

---

## Chuẩn bị biến môi trường (Production)

Khi cấu hình trên AWS, đặt các biến môi trường sau:

- `NODE_ENV=production`
- `PORT=4000`
- `HOST=0.0.0.0`
- `JWT_SECRET=<chuỗi-bí-mật-dài-ngẫu-nhiên>`
- `USE_LOCAL_SQLITE=false` (khuyên dùng Supabase Cloud hoặc `DATABASE_URL` AWS RDS để dữ liệu không bị mất khi container khởi động lại)
- `SUPABASE_URL=https://kozcrlzkipndwdxffqpn.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>`
- *(Tùy chọn)* `DATABASE_URL=postgres://user:pass@your-rds-endpoint:5432/life_os`
- *(Tùy chọn)* `GEMINI_API_KEY=...`, `OPENAI_API_KEY=...`, `FRONTEND_URL=https://ten-mien-cua-ban`

---

## Cách 1: AWS EC2 + Docker Compose (Nhanh, miễn phí với AWS Free Tier)

1. Tạo một EC2 Ubuntu 22.04/24.04 (`t2.micro` hoặc `t3.small`).
2. Mở Inbound Security Group ports: `22` (SSH), `80` (HTTP), `443` (HTTPS), và `4000` (nếu test trực tiếp).
3. SSH vào EC2, cài Docker & Git rồi chạy:

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
sudo systemctl enable --now docker
git clone https://github.com/25520460-vohoanggia/troly_canhan_AI.git
cd troly_canhan_AI
export JWT_SECRET="$(openssl rand -hex 32)"
sudo docker compose up -d --build
```

4. Kiểm tra web & API chạy thành công:

```bash
curl http://127.0.0.1:4000/api/health
```

5. *(Khuyên dùng để có HTTPS miễn phí cho cả Web và Android APK)* Trỏ tên miền về IP EC2 và bật Caddy làm reverse proxy:

```bash
sudo apt-get install -y caddy
```
Sửa `/etc/caddy/Caddyfile`:
```caddy
your-domain.com {
    reverse_proxy 127.0.0.1:4000
}
```
```bash
sudo systemctl reload caddy
```

---

## Cách 2: AWS App Runner / Amazon ECS Fargate (Tự có HTTPS, không cần quản lý server)

1. Build & đẩy Docker image lên **Amazon ECR**:

```bash
aws ecr create-repository --repository-name life-os-assistant --region ap-southeast-1
aws ecr get-login-password --region ap-southeast-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com
docker build -t life-os-assistant .
docker tag life-os-assistant:latest <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com/life-os-assistant:latest
docker push <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com/life-os-assistant:latest
```

2. Trên **AWS App Runner** -> **Create service**:
   - **Source**: Container registry -> **Amazon ECR** -> chọn image `life-os-assistant:latest`
   - **Port**: `4000`
   - **Health check path**: `/api/health`
   - **Environment variables**: thêm `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `USE_LOCAL_SQLITE=false`.
3. Sau khi deploy xong, AWS App Runner cấp ngay URL dạng `https://xxxx.ap-southeast-1.awsapprunner.com`.

---

## Kết nối Android APK với Web AWS vừa Deploy

1. Mở ứng dụng trên điện thoại -> ở màn hình Đăng nhập bấm **"⚙️ Cấu hình Server AWS / LAN"** (hoặc vào **Cài đặt -> Cấu hình địa chỉ Server nâng cao**).
2. Dán URL AWS vừa có (ví dụ `https://xxxx.ap-southeast-1.awsapprunner.com` hoặc `http://<EC2-IP>:4000`) -> bấm **Lưu**.
3. Hoặc gửi lại URL AWS đó để cập nhật thành `DEFAULT_API_URL` mặc định trong file APK.
