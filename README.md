# ⛵ Answer Regatta

Game đua thuyền 3D trả lời câu hỏi tiếng Anh cho lớp học. TV/máy chiếu chiếu cuộc đua, mỗi học sinh vào bằng điện thoại (quét QR) và điều khiển một chiếc thuyền. Trả lời đúng thì thuyền tăng tốc, đúng nhanh nhất thì tăng tốc mạnh nhất, sai thì thuyền chậm lại. Câu khó có hộp vật phẩm: khiên, tên lửa, vỏ chuối.

*A 3D boat-racing English quiz: the TV shows the race, students answer on their phones. Up to 15 players.*

## Chơi thế nào

1. Mở game trên máy tính nối TV: `https://kraith-tc.github.io/Regatta-Racing/`
2. Học sinh quét QR trên TV, nhập tên (hỗ trợ đầy đủ dấu tiếng Việt) → mỗi người một thuyền 3D (10 kiểu thuyền: Ca nô, Thuyền đôi, Mô tô nước, Thuyền buồm, Vịt vàng, Kỳ lân vòng xoay, Cưỡi cá mập, Thuyền chuối, Thuyền thúng VN, Tàu ngầm + hơn 45 phụ kiện 3D xoay 360°).
3. Bấm **Start race**. Mỗi câu: học sinh chọn đáp án trên điện thoại.
4. Hết giờ (hoặc tất cả đã trả lời): TV hiện đáp án đúng, các thuyền chạy:
   - Đúng: tăng tốc. Người đúng **nhanh nhất** được tăng tốc mạnh nhất.
   - Sai: thuyền chậm lại (bốc khói). Không trả lời: thuyền chạy chậm.
5. Câu có 🎁 **ITEM BOX** (câu đánh dấu khó): ai trả lời đúng đều nhận 1 vật phẩm, bấm nút trên điện thoại để dùng:
   - 🛡️ **Khiên bong bóng**: chặn 1 lần tên lửa / thủy lôi (hết sau 3 câu).
   - 🚀 **Tên lửa**: bắn thuyền ngay trước mặt, đẩy lùi. Người dẫn đầu bắn thì được tăng tốc.
   - 💣 **Thủy lôi có gai**: thả vào thuyền ngay phía sau, nổ đẩy nó lùi.
6. Thuyền đầu tiên qua vạch **FINISH** thắng (hoặc xa nhất khi hết câu hỏi).

Giáo viên bấm **Next** để sang câu tiếp, hoặc bật *Next question automatically* trong Cài đặt.

## Các chế độ mở

| Link | Dùng cho |
|---|---|
| `…/` | Một tab đầy đủ: TV + nút giáo viên |
| `…/?ctl=1` | Tab giáo viên (đáp án, nút điều khiển, cài đặt). Bấm **Open TV window** để mở tab TV trên màn hình thứ 2 |
| `…/?tv=1` | Tab TV (ẩn mọi nút giáo viên) |
| `…/?room=MÃ` | Điện thoại học sinh (link trong QR) |

Phím tắt trên TV: `Space` = bước tiếp, `P` tạm dừng, `U` hoàn tác, `M` tắt tiếng, `F` toàn màn hình.

## Câu hỏi

Cùng định dạng CSV với Class Fighter / Answer Clash (Cài đặt → Câu hỏi → Nhập CSV, hoặc **Tải file CSV mẫu**). Cột: `question,correct,wrong1,wrong2,wrong3,hard`. Có 3 loại câu:

| Loại | Cách ghi | Ví dụ |
|---|---|---|
| Trắc nghiệm | `correct` = đáp án đúng, `wrong1-3` = 1 đến 3 đáp án sai | `She ___ to school every day.,goes,go,going,gone,` |
| Đúng / sai | `correct` = `True` hoặc `False`, `wrong1` = cái còn lại, `wrong2-3` trống. Luôn hiện True trước, False sau | `The sun rises in the west.,False,True,,,` |
| Điền từ | Câu có chỗ trống `___`, `correct` = từ cần điền, `wrong1-3` trống → học sinh gõ. Nhiều đáp án đúng ngăn bằng `/`. Tự động nhận cả dạng viết tắt (đủ dấu nháy `'`) lẫn viết đủ (`can't` ↔ `cannot` ↔ `can not`, `don't` ↔ `do not`...). Nếu câu gợi ý chữ đầu (`h___`) thì gõ cả từ hay chỉ phần còn thiếu đều đúng | `I'm h___. Can I have a sandwich?,hungry,,,,` |

- Trong **Cài đặt → Câu hỏi**: có **Kho bộ đề đã lưu** (lọc theo nhãn lớp, tìm kiếm tức thì, đồng bộ Google Cloud), **Bảng sửa câu trực quan**, dán thẳng từ **Excel / Word / ChatGPT**, và nút **Copy lệnh tạo đề AI**.

- `hard` = `x` → câu khó → hộp vật phẩm (dùng được cho cả 3 loại).
- Câu có dấu phẩy hoặc ngoặc kép thì bọc trong `"..."`, ngoặc kép bên trong ghi `""`.
- Dòng bắt đầu bằng `#` là ghi chú, game bỏ qua.
- File mẫu: [`data/questions-sample.csv`](data/questions-sample.csv) (đủ 3 loại).

## Mạng

Mặc định dùng PeerJS (miễn phí, không cần cài đặt). Nếu điện thoại không kết nối được qua Wi-Fi trường, nhập URL Firebase Realtime Database ở Cài đặt → Mạng (giống Answer Clash).

## Cấu trúc thư mục

```
src/
  index.html            khung trang (TV, tab giáo viên, điện thoại)
  styles/               base · host (TV) · phone · ctl (giáo viên)
  js/
    main.js             chọn vai trò theo URL
    core/               config, i18n EN/VI, câu hỏi CSV, âm thanh, lưu trữ, QR
    net/                PeerJS · Firebase relay · local relay (test)
    host/               luật đua (engine), mạng, giao diện TV, cài đặt, tab giáo viên
    scene/              three.js: biển, bầu trời, thuyền, vệt sóng, vật phẩm, đường đua
    phone/              màn hình điện thoại
data/                   câu hỏi mẫu
assets/brand/           intro + watermark Kiên Khúc
vendor/                 PeerJS, qrcode-generator (MIT)
scripts/                build.mjs (đóng gói 1 file), serve.mjs, add_brand.py
tests/                  unit (câu hỏi), e2e (TV + 3 điện thoại + bot), ctl, visual
docs/                   kiến trúc và luật chi tiết
.github/workflows/      CI (build + test) và deploy GitHub Pages
```

## Phát triển

```bash
npm install
npm run build        # -> dist/index.html (1 file, chạy offline phần TV)
npm run serve        # http://localhost:8080
npm test             # unit + build + e2e + tab giáo viên (cần Chromium của Playwright)
npm run test:visual  # ảnh chụp 1080p / 4K / cửa sổ nhỏ vào tests/shots/
```

Thử không cần điện thoại: mở `http://localhost:8080/?net=local`, rồi mở link điện thoại (có `&net=local`) ở các tab khác cùng trình duyệt.

Xem thêm: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/GAME-RULES.md](docs/GAME-RULES.md).

---
By Kiên Khúc
