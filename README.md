# CKEY Chat UI

Giao diện Web Chat chuẩn **Mobile & PC (PWA)** chạy trực tiếp trên trình duyệt, không cần backend, chuyên dùng cho **CKEY.VN** (`deepseek-v4-1-flash-1017-uncensored` và hơn 700 model OpenAI-compatible khác).

## Tính năng chính
- **An toàn tuyệt đối:** Không lưu API Key trên server hay GitHub — key chỉ lưu trong `localStorage` của từng thiết bị và gọi thẳng tới `https://api.xah.io/v1` (hoặc `https://ckey.vn/v1`).
- **Tối ưu cho điện thoại:** Giao diện responsive (`100dvh`, `safe-area-inset`), menu trượt, hỗ trợ cài như app (**Add to Home Screen** trên iOS / Android).
- **Streaming SSE trực tiếp:** Hiển thị chữ chạy mượt, nút **Dừng trả lời**, khối **Quá trình suy nghĩ (`<think>` / `reasoning_content`)** thu gọn được.
- **Chọn Model thông minh:** Tải danh sách model trực tiếp từ `/v1/models`, hiện giá VND, bộ lọc nhanh (`Uncensored`, `DeepSeek`, `GPT`, `Claude`, `Gemini`, `Qwen`) hoặc nhập Model ID tùy chỉnh.
- **Theo dõi số dư & chi phí CKEY (VND):** Nút **Ví** trên thanh công cụ hiển thị số dư còn lại, chi phí hôm nay, tổng đã tiêu, bảng đơn giá model đang chọn và tự trừ tiền sau mỗi tin nhắn theo `usage` + giá VND thực tế từ `/v1/models`.
- **Khóa mật khẩu, Chống BOT & Đồng bộ PC ⇄ Điện thoại (E2E Encrypted):**
  - Màn hình khóa mật khẩu **PBKDF2-SHA256 (210.000 vòng)** + **so sánh constant-time** (chống dò từng ký tự), **bẫy Honeypot ẩn**, **khóa lũy tiến** (sai 3 → 30s, 5 → 2p, 7 → 10p, 10 → 1h), **micro-PoW SHA-256** và **thanh kéo xác minh người thật** sau 2 lần sai.
  - Hỗ trợ xuất/nhập **file đồng bộ mã hóa AES-256-GCM (`.ckeyvault`)** giữa PC và điện thoại ngay lập tức không cần server.
  - Kèm sẵn backend **Cloudflare Worker + KV** tại [worker/](./worker/) (1 Worker duy nhất lo đủ 4 việc: khóa mật khẩu server-side + IP rate-limit + Turnstile, đồng bộ chat E2E tự động, và đồng bộ số dư thật từ `ckey.vn/api/profile`).
- **Markdown đầy đủ & an toàn:** Bảng biểu, tiêu đề, danh sách, block code kèm nút Copy.
- **Quản lý lịch sử & Sao lưu:** Lưu nhiều đoạn chat, đổi tên, tìm kiếm, xuất/nhập JSON để đồng bộ giữa PC và điện thoại.
- **Hỗ trợ đính kèm ảnh (Vision):** Tự nén ảnh trước khi gửi.

## Cách dùng trên điện thoại / máy tính
1. Mở link web GitHub Pages của dự án.
2. Nhấn **Nhập Key** (hoặc **Cài đặt**).
3. Dán **API Key CKEY.VN** của bạn và bấm **Kiểm tra kết nối** → **Lưu cài đặt**.
4. Bắt đầu chat ngay! (Trên điện thoại, bạn có thể bấm *Chia sẻ / Menu → Thêm vào Màn hình chính* để mở như app riêng.)
