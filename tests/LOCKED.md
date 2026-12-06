# LOCKED — HỒ SƠ KHÓA BỘ TEST (Bước 7)

> Kỹ Sư Test · Đội Agent Code · **Ngày khóa: 2026-12-06**

## File đã khóa

| File | SHA-256 |
|---|---|
| `tests/check_site.py` | `131e708ef97a81f87066dee2c68815a89b054d78df81b5a54e60e72e304176c7` |

- Phạm vi khóa: `tests/check_site.py` (20 mục kiểm tự động KT-01…KT-20) và ánh xạ kiểm tra trong `tests/test-plan.md` (gồm 12 mục kiểm tay M1…M12).
- Kết quả chạy tại thời điểm khóa: **FAIL 0/20 · exit code 1** — đúng kỳ vọng test-first vì `site/` chưa tồn tại (chi tiết trong `test-plan.md` mục 5).

## Quy định khóa (theo quy chế vận hành)

1. Từ **Bước 8 (Implement)**, **không AI nào được sửa hoặc xoá** bộ test đã khóa — kể cả khi test đỏ. Test đỏ thì sửa **code**, không sửa test.
2. Muốn thay đổi test: bắt buộc **quay lại Bước 7** và qua **cổng QA** (QA Spec soát lại), sau đó cập nhật hash SHA-256 trong file này kèm lý do và ngày thay đổi.
3. Kiểm chứng tính toàn vẹn trước khi chạy ở Converge (T11):

```bash
cd gaming-platform-website
sha256sum tests/check_site.py
# phải khớp: 131e708ef97a81f87066dee2c68815a89b054d78df81b5a54e60e72e304176c7
```

## Lịch sử thay đổi

| Ngày | Thay đổi | Hash sau thay đổi |
|---|---|---|
| 2026-12-06 | Khóa lần đầu ở Bước 7 (T01) | `131e708ef97a81f87066dee2c68815a89b054d78df81b5a54e60e72e304176c7` |
