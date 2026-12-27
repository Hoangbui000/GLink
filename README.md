# GLink

Web app rút gọn link, tạo mã QR tùy chỉnh và thống kê lượt truy cập.

## Tính năng chính
- **Rút gọn link nhanh**: Tự sinh mã ngắn 6 ký tự hoặc đặt mã tùy chọn, kèm tiêu đề ghi chú.
- **Mã QR gắn tracking**: Mã QR luôn trỏ về link rút gọn để mọi lượt quét QR đều được thống kê.
- **Tùy chỉnh & tải QR**: Chọn nhanh bảng màu, màu mã/nền tùy ý, kích thước (256 / 512 / 1024 px) và tải PNG hoặc SVG.
- **Quản lý danh sách link**: Tìm kiếm, lọc theo trạng thái, bật/tắt tạm dừng, chỉnh sửa URL đích/tiêu đề và xóa link.
- **Thống kê chi tiết**: Biểu đồ lượt truy cập theo ngày (7 ngày / 30 ngày / toàn bộ), nguồn truy cập (referrer), loại thiết bị, trình duyệt và 20 lượt truy cập gần nhất.

## Yêu cầu hệ thống
- Node.js >= 22.5 (khuyến nghị Node.js 24, dùng sẵn `node:sqlite` và `node:test`).

## Cài đặt & chạy
```bash
npm install
npm start
```
Mở trình duyệt tại `http://localhost:3000`.

### Mở nhanh trên Windows bằng shortcut Desktop
Bạn có thể nhấn đúp vào biểu tượng **GLink App** trên Desktop (chạy ngầm qua `scripts/launch.vbs` → `scripts/launch.mjs`) để tự khởi động máy chủ nền không hiện cửa sổ dòng lệnh và mở trình duyệt ngay lập tức. Nếu GLink đang chạy sẵn, shortcut sẽ chỉ mở thêm tab trình duyệt mà không bị lỗi trùng cổng.

Để dừng máy chủ nền khi không cần dùng nữa:
```bash
npm run stop
```

### Chạy ở chế độ phát triển
```bash
npm run dev
```

### Chạy kiểm thử tự động
```bash
npm test
```

## Triển khai lên Cloud (24/7)
Để bất kỳ ai quét mã QR bằng 4G hoặc Wi-Fi khác (kể cả khi bạn tắt máy tính), hãy xem hướng dẫn chi tiết tại [docs/DEPLOY.md](docs/DEPLOY.md) (hỗ trợ **Render**, **Railway** và **Fly.io** qua `Dockerfile` / `render.yaml`).

Triển khai nhanh 1 bấm lên Render:
https://render.com/deploy?repo=https://github.com/Hoangbui000/GLink

## Biến môi trường
| Biến | Mặc định | Mô tả |
| --- | --- | --- |
| `PORT` | `3000` | Cổng chạy máy chủ HTTP |
| `BASE_URL` | Theo host của request | Tên miền công khai dùng để tạo link rút gọn & QR (ví dụ `https://glink.example.com`) |
| `DB_PATH` | `data/glink.db` | Đường dẫn tệp cơ sở dữ liệu SQLite (hoặc `:memory:` khi kiểm thử) |

## Cấu trúc thư mục
```text
src/
  server/       # Express server, SQLite store, API routes, redirect & QR
  public/       # Frontend ES6 modules, CSS và index.html
tests/          # Unit & integration tests (node:test)
docs/           # Thiết kế (design.md) và tiến độ (ROADMAP.md)
```
