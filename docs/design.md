# Thiết kế ứng dụng GLink

## 1. Mục tiêu
GLink là web app gọn nhẹ giúp người dùng:
- Rút gọn URL dài thành link ngắn dễ chia sẻ (tự sinh mã hoặc đặt mã tùy chọn).
- Tự động tạo mã QR trỏ về **link rút gọn** để mọi lượt quét QR đều được thống kê lượt truy cập.
- Tùy chỉnh màu sắc, kích thước mã QR và tải về định dạng PNG / SVG.
- Quản lý danh sách link (tìm kiếm, lọc trạng thái, bật/tắt, sửa URL đích/tiêu đề, xóa).
- Xem thống kê lượt truy cập theo thời gian (7 ngày / 30 ngày / toàn bộ), nguồn truy cập (referrer), loại thiết bị, trình duyệt và lịch sử truy cập gần nhất.

## 2. Phương án kiến trúc đã chọn
| Phương án | Đánh giá | Quyết định |
| --- | --- | --- |
| **Node.js + Express + `node:sqlite` + Frontend ES6 module thuần** | Không cần bước build, chỉ 2 dependency (`express`, `qrcode`), không cần biên dịch C++ addon, khởi động nhanh, dễ triển khai. | **Đã chọn** |
| React + Vite + Express | Nhiều lớp cấu hình và bundler hơn mức cần thiết cho 3 màn hình chính. | Không chọn |

## 3. Lược đồ cơ sở dữ liệu (SQLite)
- `links`: `id`, `code` (UNIQUE COLLATE NOCASE), `original_url`, `title`, `is_active`, `created_at`, `updated_at`.
- `clicks`: `id`, `link_id` (FK ON DELETE CASCADE), `clicked_at`, `referrer`, `device_type`, `browser`, `os`, `ip_hash`.
- Chỉ mục: `idx_clicks_link_time(link_id, clicked_at)`.

## 4. Quy tắc vận hành & bảo mật
- Chuyển hướng dùng HTTP `302` kèm `Cache-Control: no-store, no-cache, must-revalidate` để trình duyệt không cache bỏ qua bước đếm lượt truy cập.
- Chỉ chấp nhận URL giao thức `http:` / `https:` có hostname hợp lệ; từ chối `javascript:`, `data:` và chuỗi quá 2048 ký tự.
- Mã tùy chọn dài 3–32 ký tự (`a-z`, `A-Z`, `0-9`, `-`, `_`) và không trùng các đường dẫn hệ thống (`api`, `assets`, `styles`, `js`, `health`, ...).
- Địa chỉ IP không lưu thô — chỉ lưu mã băm SHA-256 cắt ngắn 16 ký tự để bảo vệ quyền riêng tư.
- Giao diện người dùng escape toàn bộ dữ liệu động trước khi render HTML.

## 5. Ngôn ngữ thị giác
- Bảng màu Crisp Drafting Paper & Ink: nền `#F7F8FA`, bề mặt `#FFFFFF`, viền `#D9E0E8`, mực chính `#111827`, màu nhấn Signal Cobalt `#0F52BA`.
- Typography: `Be Vietnam Pro` cho giao diện tiếng Việt, `JetBrains Mono` cho mã rút gọn / URL.
- Đáp ứng WCAG 2.1 AA (tương phản, `:focus-visible`, ARIA, `<dialog>` gốc, tôn trọng `prefers-reduced-motion`) và responsive cho mobile, tablet, desktop.
