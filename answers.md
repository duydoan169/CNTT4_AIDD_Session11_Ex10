# Phân tích bộ test `ex10/app` (`tests/mixed.test.js`)

## 1. Bảng đánh giá 10 test ban đầu

Nguồn đối chiếu đặc tả: [docs/specs/weekly-booking.md](docs/specs/weekly-booking.md).

| Mã | Tên test | Canh điều gì | Vấn đề phát hiện | Kết luận | Bằng chứng |
|---|---|---|---|---|---|
| `T01` | `đặt được một lịch hợp lệ` | Đặt lịch đơn hợp lệ trả `201` và lưu bản ghi `status = 'booked'` | Không | **Giữ** | Kiểm tra cả HTTP `201` lẫn dữ liệu lưu từ `/api/bookings`; chạy độc lập được |
| `T02` | `đặt lịch thành công trả 201` | Đặt lịch đơn trả `201` | **Trùng nhau** | **Bỏ** | Trùng hoàn toàn mục đích với `T01` nhưng yếu hơn (không kiểm tra bản ghi đã lưu) |
| `T03` | `đặt chồng giờ cùng phòng bị từ chối` | Đặt chồng một phần khung giờ (`09:30–10:30` chồng `09:00–10:00`) bị từ chối `409` | Không | **Giữ** | Khi bỏ kiểm tra `clash` ở `server/index.js`, `T03` báo đỏ (`fail`) |
| `T04` | `đặt trùng đúng giờ bị từ chối` | Đặt trùng khít khung giờ (`09:00–10:00`) bị từ chối `409` | **Trùng nhau** | **Gộp** | Cùng canh quy tắc chống trùng giờ (`clash`) như `T03`; gộp thành 1 case trong `T03` |
| `T05` | `giờ ngược bị từ chối` | Đặt giờ kết thúc trước giờ bắt đầu (`11:00`–`10:00`) | **So lỏng** | **Sửa** | Dùng `assert.ok(response.status >= 200)` — khi bỏ chặn `endTime <= startTime` ở `server/index.js`, toàn bộ 10 test vẫn xanh (`10 pass, 0 fail`). Sửa thành `assert.equal(response.status, 400)` |
| `T06` | `nội dung chỉ có dấu cách vẫn được nhận` | Gửi `title: '   '` | **Sai đặc tả** (và lộ lỗi code) | **Sửa** | Theo `weekly-booking.md` mục 4.2, thiếu `Nội dung` phải bị chặn ngay ở bước kiểm tra đầu vào (`400`). `T06` lại khẳng định `201` vì `server/index.js` chỉ check `!title` mà chưa `.trim()` |
| `T07` | `tạo lịch chuẩn bị cho test hủy` | Tạo lịch `'Chờ hủy'` làm dữ liệu đầu vào cho `T08` | **Phụ thuộc test khác** + **Trùng nhau** | **Bỏ** | Không canh quy tắc mới nào (trùng `T01`), chỉ là bước setup state cho `T08` |
| `T08` | `hủy được lịch đã tạo` | Hủy lịch đơn (`PATCH /api/bookings/:id/cancel` với `scope: 'single'`) | **Phụ thuộc test khác** + **So lỏng** | **Sửa** | Chạy riêng `node --test --test-name-pattern=T08` bị lỗi `TypeError: Cannot read properties of undefined (reading 'id')` vì thiếu `T07`. Ngoài ra chỉ check `200`, chưa check `status === 'cancelled'` và khả năng đặt lại khung giờ |
| `T09` | `hủy các buổi còn lại giữ nguyên buổi trước` | Hủy `scope: 'following'` từ tuần 2 của chuỗi 3 tuần giữ tuần 1 `booked`, tuần 2–3 `cancelled` | Không | **Giữ** | Chạy độc lập được; khi làm hỏng SQL `date >= ?` thành `date = ?` ở `server/index.js`, `T09` báo đỏ (`fail`) |
| `T10` | `số tuần lặp bằng 1 bị từ chối` | `repeatWeekly: true, weeks: 1` bị từ chối `400` | Thiếu biên trên | **Giữ** (mở rộng thêm `weeks = 13` và `2.5`) | Chạy độc lập được, đúng đặc tả mục 4.1 (`2..12` tuần) |

---

## 2. So sánh hai phương án

| Tiêu chí | Phương án A: Sửa bộ cũ + bổ sung theo đặc tả | Phương án B: Xóa hết viết lại từ đầu theo đặc tả |
|---|---|---|
| **Công sức** | **Thấp – trung bình.** Tận dụng được 4 test đang chạy tốt (`T01`, `T03`, `T09`, `T10`) và cấu trúc helper `startTestServer`. Chỉ sửa `T05`, `T06`, `T08`, bỏ/gộp `T02`, `T04`, `T07`, và bổ sung các case `weekly-booking` còn thiếu (`T11`–`T14`). | **Cao hơn.** Phải viết lại toàn bộ từ trang trắng, đặt lại tên/dữ liệu cho cả các quy tắc cơ bản. |
| **Rủi ro mất chỗ đang canh** | **Thấp.** Đối chiếu trực tiếp từng dòng từ bảng 10 test cũ nên chắc chắn không làm rơi các rule nền (đặt đơn, trùng giờ, hủy `following`, biên `weeks`). | **Cao hơn.** Dễ tập trung vào tính năng mới (`weekly-booking`) mà bỏ sót các case cơ bản (giờ ngược, trùng giờ đơn, nội dung rỗng). |

**Lựa chọn:** Chọn **Phương án A (Sửa bộ cũ kết hợp bổ sung theo đặc tả)**.

---

## 3. Quyết định khi test sai đặc tả làm lộ lỗi code (`T06`)

- **Hiện tượng:** `BookingForm.jsx` đã kiểm tra `!form.title.trim()`, nhưng `server/index.js` chỉ kiểm tra `!title` nên chuỗi `'   '` vẫn qua được bước validate và trả `201`. `T06` cũ viết theo hành vi lỗi đó.
- **Quyết định:** **Sửa code ngay** tại `server/index.js` (trim `title` thành `cleanTitle` trước khi kiểm tra `!cleanTitle` và trước khi `INSERT`), đồng thời sửa `T06` sang kỳ vọng `400`.
- **Lý do:**
  1. Theo `docs/specs/weekly-booking.md` mục 4.2, dữ liệu đầu vào thiếu `Nội dung` phải bị chặn ngay ở bước kiểm tra đầu vào.
  2. Thay đổi rất nhỏ, cục bộ tại `POST /api/bookings` trong `server/index.js`, giúp API nhất quán với UI (`BookingForm.jsx`) và giúp bộ test sau khi sửa chạy xanh ngay mà không cần để test lỗi/skip.

---

## 4. Chứng minh bộ mới không canh kém bộ cũ (làm hỏng 3 quy tắc)

Các kết quả chạy thực tế được lưu trong thư mục [evidence/](evidence/).

| Quy tắc làm hỏng trong `server/index.js` | Kết quả bộ cũ (10 test) | Kết quả bộ mới (11 test) | Kết luận |
|---|---|---|---|
| **1. Bỏ chặn giờ ngược** (xóa `\|\| endTime <= startTime`) | **10 pass, 0 fail** (XANH — lọt lỗi vì `T05` so lỏng `>= 200`) | **10 pass, 1 fail** (`not ok 3 - T05: giờ ngược bị từ chối với mã 400`) | Bộ mới **bắt được lỗi** mà bộ cũ bỏ lọt |
| **2. Bỏ chặn trùng giờ đơn** (vô hiệu hóa `if (clash) return send(..., 409)`) | **8 pass, 2 fail** (`T03`, `T04` fail) | **10 pass, 1 fail** (`not ok 2 - T03: đặt trùng hoặc chồng giờ cùng phòng bị từ chối`) | Bộ mới **vẫn canh chặt** quy tắc trùng giờ (đã gộp `T04` vào `T03`) |
| **3. Hỏng hủy các buổi còn lại** (đổi `date >= ?` thành `date = ?` khi `scope = 'following'`) | **9 pass, 1 fail** (`T09` fail) | **10 pass, 1 fail** (`not ok 6 - T09: hủy các buổi còn lại giữ nguyên buổi trước`) | Bộ mới **vẫn canh chặt** quy tắc hủy chuỗi |

Ngoài ra, chạy riêng `node --test --test-name-pattern=T08`:
- **Trước:** `0 pass, 1 fail` (`TypeError: Cannot read properties of undefined (reading 'id')`).
- **Sau:** `1 pass, 0 fail` (chạy độc lập thành công).
