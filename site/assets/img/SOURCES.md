# NGUỒN ẢNH — site/assets/img/

> Mọi ảnh trong thư mục này là file thật tải về máy (không hotlink), theo phương án C3-d đã duyệt:
> ưu tiên ảnh miễn phí có giấy phép rõ ràng. Ảnh gốc trong mẫu Figma là tài sản có bản quyền
> (Fortnite, Call of Duty, PlayStation…) nên **không** dùng trực tiếp — chỉ dùng ảnh generic tương tự.
> Giấy phép: **Unsplash License** (miễn phí sử dụng, kể cả thương mại, không bắt buộc ghi công)
> qua địa chỉ ảnh trực tiếp images.unsplash.com như liệt kê dưới đây. Ngày tải: 2026-12-06.

| File | Vị trí trên trang | Nguồn (Unsplash — URL ảnh trực tiếp đã tải) | Ghi chú |
|---|---|---|---|
| hero-controller.jpg | S2 Hero (trang 1) | https://images.unsplash.com/photo-1592840496694-26d035b52b48?q=80&w=1000&auto=format&fit=crop | Ảnh tay cầm game generic; đội đã nhuộm tông vàng–cam bằng PIL cho gần tông mẫu (mẫu là tay cầm kim loại vàng/cam vẽ riêng, không xuất được) |
| ghost-soldier.jpg | S5 (trang 1) | https://images.unsplash.com/photo-1579912437766-7896df6d3cd3?q=80&w=1000&auto=format&fit=crop | Ảnh lính tông tối thay cho nhân vật Ghost của CoD (có bản quyền) |
| duo-1.jpg | S3 trái (trang 1) | https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=900&auto=format&fit=crop | Sân khấu esports thay ảnh Fortnite 1 |
| duo-2.jpg | S3 phải (trang 1) | https://images.unsplash.com/photo-1511512578047-dfb367046420?q=80&w=900&auto=format&fit=crop | Arcade neon thay ảnh Fortnite 2 |
| trend-1.jpg | S4 card 1 | https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=900&auto=format&fit=crop | Máy chơi game retro neon |
| trend-2.jpg | S4 card 2 | https://images.unsplash.com/photo-1560253023-3ec5d502959f?q=80&w=900&auto=format&fit=crop | Người chơi game FPS trên PC |
| trend-3.jpg | S4 card 3 | https://images.unsplash.com/photo-1538481199705-c710c4e965fc?q=80&w=900&auto=format&fit=crop | Bàn phím/setup RGB |
| trend-4.jpg | S4 card 4 | https://images.unsplash.com/photo-1605901309584-818e25960a8f?q=80&w=900&auto=format&fit=crop | Thùng PC RGB |
| video-thumb.jpg | S7 thumbnail video | https://images.unsplash.com/photo-1593305841991-05c297ba4575?q=80&w=900&auto=format&fit=crop | Ảnh gaming tông tối làm thumbnail; nút Play là HTML/CSS chồng lên |
| project-1.jpg | S8/P2-4 ảnh 1 | https://images.unsplash.com/photo-1519669556878-63bdad8a1a49?q=80&w=900&auto=format&fit=crop | Không gian neon |
| project-2.jpg | S8/P2-4 ảnh 2 | https://images.unsplash.com/photo-1533236897111-3e94666b2edf?q=80&w=900&auto=format&fit=crop | Chân dung neon (hiển thị cắt theo khung 4:3 bằng CSS) |
| project-3.jpg | S8/P2-4 ảnh 3 | https://images.unsplash.com/photo-1547394765-185e1e68f34e?q=80&w=900&auto=format&fit=crop | Màn hình gaming/công nghệ |
| project-4.jpg | S8/P2-4 ảnh 4 | https://images.unsplash.com/photo-1511882150382-421056c89033?q=80&w=900&auto=format&fit=crop | Sự kiện esports (thay ảnh TV có slogan PlayStation trong mẫu) |
| project-5.jpg | S8/P2-4 ảnh 5 | https://images.unsplash.com/photo-1598550476439-6847785fcea6?q=80&w=900&auto=format&fit=crop | Tay cầm game trên tay người chơi |
| project-6.jpg | S8/P2-4 ảnh 6 | https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?q=80&w=900&auto=format&fit=crop | Gaming neon |
| p2-card-1.jpg | P2-2 card 1 (trang 2) | https://images.unsplash.com/photo-1614294148960-9aa740632a87?q=80&w=900&auto=format&fit=crop | Ảnh neon 1 cho thẻ lớn trang 2 |
| p2-card-2.jpg | P2-2 card 2 (trang 2) | https://images.unsplash.com/photo-1621259182978-fbf93132d53d?q=80&w=900&auto=format&fit=crop | Setup gaming neon cho thẻ lớn trang 2 |

## Phần tử đồ họa không phải file ảnh (tự vẽ, không cần ghi nguồn ngoài)

- Họa tiết topographic: SVG pattern nhúng trong `css/style.css` (data URI), tự sinh.
- Watermark chữ "camos": chữ HTML/CSS thuần.
- Silhouette tay cầm ở S9: SVG outline tự vẽ nhúng trong `index.html`.
- Bản đồ thế giới ở P2-6: SVG outline lục địa đơn giản hoá tự vẽ nhúng trong `page-2.html`; ghim đỏ là CSS.
- Icon thanh dọc, logo, dấu tick, ngôi sao, avatar: SVG/CSS tự vẽ trong HTML/CSS; avatar testimonials là vòng tròn chữ cái đầu (theo plan mục 3 #21).
