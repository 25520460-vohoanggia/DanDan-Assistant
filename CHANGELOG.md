# Changelog

Mọi thay đổi đáng chú ý của **DanDan (`troly_canhan_AI`)** được ghi nhận theo chuẩn [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) và [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-12-02

### Added
- **Hybrid Edge + Cloud AI Engine (`web/src/workers/edgeAi.worker.js`, `edgeAiEngine.js`, `edgeAiHeuristics.js`):** Vận hành mô hình nhúng đa ngữ ONNX (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`, `q8`, 384 chiều) qua Web Worker (ưu tiên WebGPU, fallback WASM và heuristic cục bộ) mà không làm chậm quá trình khởi động (`<1s`).
- **On-Device PII Redaction Guard:** Tự động che giấu CCCD 12 số, OTP, số tài khoản/thẻ ngân hàng và mật khẩu ngay trên trình duyệt trước khi gửi prompt lên Cloud API.
- **On-Device Vietnamese Scam Radar (`ScamShieldPanel.jsx`):** Đối chiếu ngữ nghĩa với 12 nhóm kịch bản lừa đảo phổ biến tại Việt Nam kết hợp kiểm tra tên miền/URL rủi ro trong `<30ms` và `0 bytes` gửi lên Cloud.
- **Local Semantic Vector RAG:** Lập chỉ mục vector tại máy cho ghi chú, email, lịch trình và bản tin để trả lời câu hỏi từ kho ghi chú và tái xếp hạng Watchlist tức thì.
- **Bản tin sáng (`MorningBriefView.jsx`, `/api/brief/*`):** Tóm tắt Công nghệ & Chứng khoán 3 ý chính, đọc giọng Việt (`window.speechSynthesis`), Watchlist 6 chủ đề và thao tác lưu ghi chú / đặt lịch 1 chạm.
- **Email Autopilot (`EmailTriageSection.jsx`, `/api/emails/autopilot-sync`):** Gom nhóm 4 loại email (Lịch hẹn, Hóa đơn, Việc cần làm, Cảnh báo giả mạo), xử lý hàng loạt **Xử lý tất cả** và tự động cách ly email lừa đảo.
- **Edge AI Telemetry Popover (`EdgeAiStatusPill.jsx`):** Nút khiên hiển thị trạng thái runtime (`WebGPU`/`WASM`/`Edge Cục bộ`), số vector đã lập chỉ mục và số PII/lừa đảo đã chặn.
- **Repository Polish & Documentation:** Bổ sung `README.md` chuẩn MoMo Tech Contest 2026 kèm sơ đồ Mermaid, 6 ảnh giao diện thực tế (`docs/screenshots/`), `LICENSE` (MIT), `CHANGELOG.md` và `RELEASE_NOTES_v2.0.0.md`.

### Changed
- **Hiệu năng Optimistic UI `<16ms` (`WorkspaceContext.jsx`):** Hợp nhất dữ liệu khởi tạo qua `GET /api/workspace/bootstrap`, loại bỏ waterfall `refreshAll()` và khởi tạo DB 1 lần mỗi cold start.
- **Chế tác UI & Hệ thống 2 theme sáng (`Sứ` & `Phấn`):** Chuẩn hóa 2 theme sáng tinh gọn, loại bỏ hoàn toàn dark theme toàn cục trừ hộp thoại kính obsidian dành riêng cho **3D Crystal-Liquid WebGL Orb**.
- **3D Crystal-Liquid WebGL Orb & Apple Sound Engine (`AiOrb.jsx`, `AiCommandOverlay.jsx`, `soundEngine.js`):** Nâng cấp shader GLSL ES 1.0 thuần độ tương phản cao cùng 12 hiệu ứng âm thanh Web Audio API không phụ thuộc asset ngoài.
- **De-slop & Tinh gọn UX:** Lược bỏ biểu tượng rườm rà và thuật ngữ ML khỏi thanh điều hướng, chuẩn hóa 1 toast hoạt động cùng lúc và sửa kẹt chuyển tab trên `InboxNotesView`.

### Security & Privacy
- Hoàn thiện schema **Supabase PostgreSQL + Row Level Security (RLS)** (`backend/supabase_migration_production.sql`) cùng luồng dùng thử khách mời tách biệt dữ liệu.
- Chặn rò rỉ tệp `.db` / `.sqlite` / `.env` qua `.gitignore` và kiểm tra sạch toàn bộ lịch sử git.

[2.0.0]: https://github.com/25520460-vohoanggia/troly_canhan_AI/releases/tag/v2.0.0
