# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Phân tích 10 test trong `tests/mixed.test.js` đối chiếu với `docs/specs/weekly-booking.md`, tìm các test trùng, so lỏng, sai đặc tả, phụ thuộc test khác; sửa bộ test theo phương án giữ/sửa/gộp/bỏ + bổ sung case còn thiếu, sửa lỗi validate `title` khoảng trắng ở `server/index.js`, và chạy thử làm hỏng 3 quy tắc trước/sau. | Bảng đánh giá 10 test, cập nhật `server/index.js` (`cleanTitle`), cập nhật `tests/mixed.test.js` (11 test độc lập), file `answers.md` và log trong `evidence/`. | Chạy `npm test` (11/11 pass), chạy riêng `node --test --test-name-pattern=T08` (1/1 pass), và chạy lại 3 lần làm hỏng code để kiểm tra test đỏ đúng chỗ. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm (cả bộ cũ) | `npm test` | `tests 10, pass 10, fail 0` | Không có (nhưng `T05` so lỏng, `T06` sai đặc tả) | — |
| Trước khi làm (chạy riêng `T08`) | `node --test --test-name-pattern=T08` | `tests 1, pass 0, fail 1` | `TypeError: Cannot read properties of undefined (reading 'id')` | — |
| Xanh (bộ mới) | `npm test` | `tests 11, pass 11, fail 0` | Không có | — |
| Xanh (chạy riêng `T08`) | `node --test --test-name-pattern=T08` | `tests 1, pass 1, fail 0` | Không có | — |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Bỏ `\|\| endTime <= startTime` ở `server/index.js` | Bộ cũ: Xanh (`10/10` pass); Bộ mới: Đỏ (`10 pass, 1 fail` ở `T05`) | Khôi phục `server/index.js`; giữ nguyên `T05` mới với `assert.equal(response.status, 400)` |
| Bỏ `if (clash) return send(response, 409, ...)` ở `server/index.js` | Bộ cũ: Đỏ (`8 pass, 2 fail` ở `T03`, `T04`); Bộ mới: Đỏ (`10 pass, 1 fail` ở `T03`) | Khôi phục `server/index.js`; xác nhận `T03` đã gộp tốt cả case chồng giờ và trùng khít |
| Đổi `date >= ?` thành `date = ?` trong hủy `scope = 'following'` ở `server/index.js` | Bộ cũ: Đỏ (`9 pass, 1 fail` ở `T09`); Bộ mới: Đỏ (`10 pass, 1 fail` ở `T09`) | Khôi phục `server/index.js`; xác nhận `T09` giữ nguyên hiệu lực |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Không phát hiện lệch giữa code/test với đặc tả `docs/specs/weekly-booking.md`. Tuy nhiên lưu ý bộ test hiện tại đang kiểm tra tầng API (`server/index.js`) qua `tests/support/app-server.js`, chưa có test giao diện trình duyệt tự động cho các modal trên React.
- Phát hiện bằng cách nào: Đối chiếu `tests/mixed.test.js` và `server/index.js` với 7 tiêu chí nghiệm thu trong `docs/specs/weekly-booking.md`.
- Đã xử lý và kiểm lại ra sao: Đã chạy toàn bộ 11 test (`npm test`), chạy riêng `T08`, và chạy 3 kịch bản làm hỏng code; lưu đầy đủ log tại `evidence/`.

## 5. Giải thích bằng lời của mình

- Test nào canh quy tắc, nó gửi gì và mong gì?
  - `T01` gửi `POST /api/bookings` hợp lệ, mong `201` và `status === 'booked'`.
  - `T03` gửi 2 lịch chồng giờ và trùng giờ cùng phòng/ngày, mong `409`.
  - `T05` gửi `startTime: '11:00', endTime: '10:00'`, mong `400`.
  - `T06` gửi `title: '   '` và `''`, mong `400`.
  - `T08` tự tạo lịch, gọi `PATCH /api/bookings/:id/cancel` (`scope: 'single'`), mong `200`, `status === 'cancelled'` và đặt lại được khung giờ đó (`201`).
  - `T09`, `T14` tạo chuỗi lặp 3 tuần, hủy `following` hoặc `single`, mong mảng trạng thái đúng quy tắc.
  - `T10` gửi `weeks: 1`, `13`, `2.5` với `repeatWeekly: true`, mong `400`.
  - `T11`, `T12`, `T13` gửi chuỗi lặp không trùng (qua năm), trùng một phần (`409` `partialConflict` rồi `skipConflicts: true` -> `201`), và trùng toàn bộ (`409` không lưu bản ghi nào).
- Bộ test còn chưa canh điều gì?
  - Chưa canh trực tiếp giao diện React (màu `#b3121b`, định dạng `DD/MM/YYYY`, không dùng `<table>`, hộp thoại xác nhận tiếng Việt trên màn hình điện thoại).
