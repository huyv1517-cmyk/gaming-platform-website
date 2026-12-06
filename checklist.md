# CHECKLIST QA SPEC — Website Gaming Platform (game1)

> Bước 4 Checklist — QA Spec · Đội Agent Code · Ngày soạn: 2026-12-06
> Đối tượng kiểm: `spec.md` (mục 5 đã cập nhật theo figma-notes 2026-12-06) + `plan.md` + `clarifications.md` (Cổng 2 đã duyệt).
> Kết quả tổng: **15/17 mục ĐẠT · 2/17 mục ĐẠT CÓ ĐIỀU KIỆN (đã ghi cách xử lý, không chặn đi tiếp) · 0 mục KHÔNG ĐẠT.** *(Cập nhật 2026-12-06: mục A4 chuyển thành ĐẠT sau khi PO chốt làm cả game2 thành trang 2.)*

---

## A. Tính đầy đủ so với thiết kế thật (figma-notes.md)

| # | Mục kiểm | Kết quả | Bằng chứng / cách sửa |
|---|---|---|---|
| A1 | Mọi section của frame game1 đều có trong spec mục 5, đúng thứ tự | ✅ ĐẠT | Spec S1–S10 khớp 1-1 với 10 mục trong figma-notes (header+icon dọc → hero → 2 ảnh → trending → ảnh+chữ → tiêu đề giữa → video+checklist → projects → watermark → footer) |
| A2 | Không còn section giả định không tồn tại trong mẫu | ✅ ĐẠT | Đã loại Pricing (S7 cũ), Categories (S6 cũ), form Newsletter/CTA đăng ký (S9 cũ), Testimonials, dải stats/logo strip khỏi mục 5; ghi đính chính ngay đầu mục 5 |
| A3 | Không có section nào trong mẫu bị bỏ sót khỏi plan | ✅ ĐẠT | Plan mục 1–3, 7 bao phủ đủ S1–S10; từng ảnh của từng section đều có dòng riêng trong bảng ảnh plan mục 3 (18 mục) |
| A4 | Frame game2 được ghi nhận và xử lý phạm vi rõ ràng | ✅ ĐẠT | **Đã giải quyết:** PO quyết định 2026-12-06 làm cả game2 thành trang 2 — spec mục 5.1, plan mục 7.1 + mục 9, tasks T04b/T05b đã bao phủ; không còn điều kiện chờ PO cho mục này |
| A5 | Nội dung chữ: giữ tiếng Anh + Lorem Ipsum như mẫu (C5-a) | ✅ ĐẠT | Spec mục 5 + plan mục 10 (R8) đều ghi giữ nguyên trạng; test tĩnh ở plan mục 8 kiểm các chuỗi chữ khóa của mẫu |

## B. Tiêu chí nghiệm thu đo được (spec mục 8)

| # | Mục kiểm | Kết quả | Bằng chứng / cách sửa |
|---|---|---|---|
| B1 | Mỗi tính năng/section có ít nhất 1 tiêu chí nghiệm thu kiểm được | ✅ ĐẠT | Spec mục 8 có 11 tiêu chí; plan mục 8 ánh xạ chúng thành test tự động (đủ section, link vỡ, alt, viewport, breakpoint…) + kiểm tay (console, 3 bề rộng, bấm tương tác) |
| B2 | Tiêu chí "độ giống mẫu" có mốc số rõ, không nói chung chung | ✅ ĐẠT | C2-b: 80–90% ở bề rộng 1440px; sai lệch phải liệt kê trước trong báo cáo (spec tiêu chí 2) |
| B3 | Có tiêu chí nào không kiểm chứng được không? | ⚠️ ĐẠT CÓ ĐIỀU KIỆN | **Màu chính xác & font gốc của mẫu không kiểm chứng tuyệt đối được** (figma-notes chỉ ước lượng mắt, không có Dev Mode). Đã xử lý: cam kết giống ở mức 80–90% thay vì pixel-perfect; màu khai báo dạng token để sửa nhanh; ghi rủi ro R1 trong plan. Không còn tiêu chí nào khác thuộc loại "không kiểm được" |
| B4 | Responsive có mốc kiểm cụ thể dù mẫu không có responsive | ✅ ĐẠT | 1440/768/375px (spec tiêu chí 5) + breakpoint thiết kế 1024/768/480 (plan mục 6); PO đã xác nhận đội tự thiết kế responsive nên tiêu chí này kiểm được độc lập với mẫu |

## C. Nhất quán với Clarifications (Cổng 2)

| # | Mục kiểm | Kết quả | Bằng chứng / cách sửa |
|---|---|---|---|
| C1 | Plan không mâu thuẫn quyết định C1-c…C10-a đã duyệt | ✅ ĐẠT | Đối chiếu từng câu: C2-b (giống 80–90%) · C3-d (bảng ảnh thay thế + SOURCES.md) · C4-a (1 trang game1, game2 chờ PO) · C5-a (giữ tiếng Anh) · C7-b (9 hiệu ứng mức vừa, plan mục 7) · C8-a (Fontshare: Clash Display + Satoshi) · C9-a (file://, đường dẫn tương đối, self-host font) · C10-a (ưu tiên giống mẫu — loại marquee/counter/tab/pricing-form vì mẫu không có) |
| C2 | Không còn tham chiếu mâu thuẫn tới các câu hỏi đã đổi số | ⚠️ ĐẠT CÓ ĐIỀU KIỆN | Spec cũ dùng số câu lệch với clarifications.md thật (spec mục 3/4/7 ghi hiệu ứng là "câu C6", font là "câu C7", cách mở file là "câu C8"; clarifications thật: hiệu ứng = C7, font = C8, mở file = C9). Nội dung không sai nhưng số hiệu gây nhầm khi tra cứu. **Cách sửa: Thư Ký Spec đồng bộ lại số câu trong spec ở lần sửa tới (việc nhỏ, không đổi phạm vi); plan.md này đã dùng đúng số câu của clarifications.md** |
| C3 | Các nguồn tham khảo hiệu ứng chỉ áp dụng ở vị trí mẫu có thật | ✅ ĐẠT | Plan mục 7 liệt kê rõ nhóm "chủ động không làm": pricing/form (cta.gallery), split-band newsletter & CTA banner footer (footer.design), marquee/counter/tab (motionsites/studio) — vì mẫu không có vị trí đặt |
| C4 | Ràng buộc an toàn/bản quyền được phản ánh đầy đủ | ✅ ĐẠT | Không dùng ảnh gốc có bản quyền, không hotlink, không subset font, không host công khai — spec mục 3.2 + plan R2/R3 |

## D. Tính khả thi của Plan

| # | Mục kiểm | Kết quả | Bằng chứng / cách sửa |
|---|---|---|---|
| D1 | Công nghệ đúng ràng buộc: HTML/CSS/JS thuần, không framework/build | ✅ ĐẠT | Plan mục 1–2; test tĩnh plan mục 8 có mục quét chuỗi cấm (react/vue/tailwind/bootstrap) |
| D2 | Mỗi rủi ro lớn có cách phòng cụ thể | ✅ ĐẠT | Plan mục 10 có 9 rủi ro R1–R9 kèm cách phòng |
| D3 | Bộ test cho trang tĩnh đã được định nghĩa trước Implement | ✅ ĐẠT | Plan mục 8: `check_site.py` (Python stdlib, 8 nhóm kiểm) + kiểm tay; sẽ được viết & khóa ở Bước 7 theo quy chế |
| D4 | Font có phương án dự phòng khi không tải được | ✅ ĐẠT | Self-host woff2 nguyên bản + fallback stack hệ thống (plan mục 4) — thỏa cả ràng buộc spec mục 4 về font offline |

---

## Kết luận cổng Checklist

- **ĐẠT — cho đi tiếp sang Bước 5 Tasks**, kèm 2 điều kiện theo dõi còn lại (không phải làm lại từ đầu):
  1. ~~**A4:** quyết định về game2~~ — **ĐÃ GIẢI QUYẾT 2026-12-06:** PO chốt làm cả game2 thành trang 2, đã cập nhật spec/plan/tasks.
  2. **B3:** chấp nhận màu/font ở mức ước lượng trong biên giống 80–90%; liệt kê vào báo cáo sai lệch ở Converge.
  3. **C2:** đồng bộ số hiệu câu Clarify trong spec.md (C6→C7 hiệu ứng, C7→C8 font, C8→C9 mở file) ở lần sửa spec tiếp theo — đã thành task T12 trong tasks.md.
