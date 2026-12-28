import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('T01: đặt được một lịch hợp lệ', async () => {
  const response = await app.book({date: '2099-03-02', title: 'Kế hoạch tuần'});
  assert.equal(response.status, 201);
  const saved = (await app.listBookings()).find((item) => item.title === 'Kế hoạch tuần');
  assert.equal(saved.status, 'booked');
});

test('T03: đặt trùng hoặc chồng giờ cùng phòng bị từ chối', async () => {
  const first = await app.book({date: '2099-03-11', startTime: '09:00', endTime: '10:00'});
  assert.equal(first.status, 201);

  const overlap = await app.book({date: '2099-03-11', startTime: '09:30', endTime: '10:30'});
  assert.equal(overlap.status, 409);

  const exact = await app.book({date: '2099-03-11', startTime: '09:00', endTime: '10:00'});
  assert.equal(exact.status, 409);
});

test('T05: giờ ngược bị từ chối với mã 400', async () => {
  const response = await app.book({date: '2099-03-13', startTime: '11:00', endTime: '10:00'});
  assert.equal(response.status, 400);
});

test('T06: nội dung rỗng hoặc chỉ có dấu cách bị từ chối với mã 400', async () => {
  const spaceOnly = await app.book({date: '2099-03-14', title: '   '});
  assert.equal(spaceOnly.status, 400);

  const empty = await app.book({date: '2099-03-14', title: ''});
  assert.equal(empty.status, 400);
});

test('T08: hủy lịch đơn đổi trạng thái thành cancelled và mở lại khung giờ', async () => {
  const created = await app.book({date: '2099-03-15', title: 'Lịch tự tạo để hủy'});
  assert.equal(created.status, 201);

  const target = (await app.listBookings()).find((item) => item.title === 'Lịch tự tạo để hủy');
  assert.ok(target);

  const cancelRes = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.status, 'cancelled');

  const updated = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(updated.status, 'cancelled');

  const rebook = await app.book({date: '2099-03-15', title: 'Đặt lại khung giờ đã hủy'});
  assert.equal(rebook.status, 201);
});

test('T09: hủy các buổi còn lại giữ nguyên buổi trước', async () => {
  const created = await app.book({date: '2099-04-06', repeatWeekly: true, weeks: 3});
  assert.equal(created.status, 201);

  const series = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  const cancelRes = await app.api(`/api/bookings/${series[1].id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(cancelRes.status, 200);

  const statuses = (await app.listBookings())
    .filter((item) => item.seriesId === created.body.seriesId)
    .map((item) => item.status);
  assert.deepEqual(statuses, ['booked', 'cancelled', 'cancelled']);
});

test('T10: số tuần lặp ngoài phạm vi 2..12 bị từ chối với mã 400', async () => {
  const tooFew = await app.book({date: '2099-05-04', repeatWeekly: true, weeks: 1});
  assert.equal(tooFew.status, 400);

  const tooMany = await app.book({date: '2099-05-04', repeatWeekly: true, weeks: 13});
  assert.equal(tooMany.status, 400);

  const nonInt = await app.book({date: '2099-05-04', repeatWeekly: true, weeks: 2.5});
  assert.equal(nonInt.status, 400);
});

test('T11: đặt lịch lặp hằng tuần tạo đúng các ngày cách nhau 7 ngày kể cả qua năm', async () => {
  const created = await app.book({
    date: '2099-12-28',
    title: 'Họp giao ban cuối năm',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.createdCount, 3);
  assert.deepEqual(created.body.dates, ['2099-12-28', '2100-01-04', '2100-01-11']);

  const saved = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(saved.length, 3);
  assert.deepEqual(saved.map((item) => item.date), ['2099-12-28', '2100-01-04', '2100-01-11']);
});

test('T12: trùng một phần tuần trả về ngày trùng và cho phép đặt các tuần còn trống', async () => {
  const single = await app.book({date: '2099-06-08', title: 'Lịch đơn chắn tuần 2'});
  assert.equal(single.status, 201);

  const partial = await app.book({
    date: '2099-06-01',
    title: 'Chuỗi gặp trùng',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(partial.status, 409);
  assert.equal(partial.body.partialConflict, true);
  assert.deepEqual(partial.body.conflictDates, ['2099-06-08']);
  assert.deepEqual(partial.body.availableDates, ['2099-06-01', '2099-06-15']);

  const beforeSkip = (await app.listBookings()).filter((item) => item.title === 'Chuỗi gặp trùng');
  assert.equal(beforeSkip.length, 0);

  const skipped = await app.book({
    date: '2099-06-01',
    title: 'Chuỗi gặp trùng',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });
  assert.equal(skipped.status, 201);
  assert.deepEqual(skipped.body.dates, ['2099-06-01', '2099-06-15']);
});

test('T13: trùng toàn bộ tuần bị từ chối và không tạo bản ghi nào', async () => {
  await app.book({date: '2099-07-06', title: 'Chắn tuần 1'});
  await app.book({date: '2099-07-13', title: 'Chắn tuần 2'});

  const allBlocked = await app.book({
    date: '2099-07-06',
    title: 'Chuỗi bị trùng hết',
    repeatWeekly: true,
    weeks: 2,
  });
  assert.equal(allBlocked.status, 409);
  assert.equal(allBlocked.body.partialConflict, undefined);

  const saved = (await app.listBookings()).filter((item) => item.title === 'Chuỗi bị trùng hết');
  assert.equal(saved.length, 0);
});

test('T14: chỉ hủy một buổi trong chuỗi giữ nguyên các buổi còn lại', async () => {
  const created = await app.book({date: '2099-08-03', repeatWeekly: true, weeks: 3});
  assert.equal(created.status, 201);

  const series = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  const cancelRes = await app.api(`/api/bookings/${series[0].id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(cancelRes.status, 200);

  const statuses = (await app.listBookings())
    .filter((item) => item.seriesId === created.body.seriesId)
    .map((item) => item.status);
  assert.deepEqual(statuses, ['cancelled', 'booked', 'booked']);
});
