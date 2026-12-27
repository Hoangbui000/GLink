# Hướng dẫn triển khai GLink lên Cloud (24/7)

GLink đã sẵn sàng chạy trên bất kỳ nền tảng hỗ trợ Docker nào với `Dockerfile` và `render.yaml`. Máy chủ đã bật `trust proxy` để tự nhận đúng giao thức `https://` và tạo mã QR/link rút gọn công khai cho điện thoại quét từ mọi nơi (4G / Wi-Fi khác, kể cả khi tắt máy tính).

---

## 1. Render (nhanh nhất — 1 bấm từ Blueprint)

1. Mở đường dẫn triển khai từ Blueprint:
   https://render.com/deploy?repo=https://github.com/Hoangbui000/GLink
2. Đăng nhập Render bằng tài khoản GitHub `Hoangbui000`.
3. Xác nhận tạo dịch vụ `glink` (đã cấu hình sẵn trong `render.yaml`, kiểm tra sức khỏe tại `/api/health`).
4. Sau khi build xong (~1–2 phút), bạn sẽ nhận link dạng `https://glink-xxxx.onrender.com`.

> **Lưu ý gói miễn phí (Free) trên Render:**
> - Khi không có người truy cập trong ~15 phút, dịch vụ sẽ tạm ngủ và mất khoảng 30–50 giây để thức dậy ở lượt mở đầu tiên.
> - Ổ đĩa của gói Free là tạm thời (dữ liệu SQLite `glink.db` sẽ bị xóa khi redeploy). Nếu cần giữ dữ liệu lâu dài trên Render, hãy nâng cấp gói Starter và gắn **Persistent Disk** tại mount path `/app/data`.

---

## 2. Railway (khuyên dùng nếu muốn giữ dữ liệu SQLite bền vững)

1. Truy cập https://railway.app và đăng nhập bằng GitHub.
2. Chọn **New Project → Deploy from GitHub repo → `Hoangbui000/GLink`**.
3. Railway tự nhận diện `Dockerfile`. Vào tab **Variables**, thêm:
   - `DB_PATH=/app/data/glink.db`
4. Vào tab **Volumes**, tạo một Volume gắn vào mount path `/app/data` để dữ liệu link & thống kê không mất khi redeploy.
5. Vào **Settings → Networking → Generate Domain** để lấy link `https://...up.railway.app`.

---

## 3. Fly.io

Yêu cầu đã cài `flyctl` và đăng nhập (`fly auth login`).

```bash
fly launch --no-deploy
fly volumes create glink_data --size 1 --region sin
```

Thêm phần mount volume vào `fly.toml` vừa tạo:

```toml
[mounts]
  source = "glink_data"
  destination = "/app/data"
```

Sau đó đặt biến môi trường và deploy:

```bash
fly secrets set DB_PATH=/app/data/glink.db
fly deploy
```

---

## Tên miền riêng (tùy chọn)

Khi gắn tên miền riêng trên bất kỳ nền tảng nào ở trên, đặt thêm biến môi trường:

```text
BASE_URL=https://link.ten-mien-cua-ban.com
```

Khi đặt `BASE_URL`, toàn bộ link rút gọn và mã QR mới/cũ đều tự động dùng tên miền này (không có dấu `/` ở cuối).
