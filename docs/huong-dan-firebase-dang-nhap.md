# Answer Regatta: đăng nhập Google và lưu cài đặt theo tài khoản

Làm **một lần** trong Firebase Console. Mất khoảng 10 phút. Dùng chung project Firebase với Answer Clash (`answer-clash-d5c2c`).

## Cách hoạt động (đọc nhanh)

- Giáo viên đăng nhập bằng Google. Cài đặt và bộ câu hỏi được lưu ở `regatta/users/<mã tài khoản>/settings` trong Realtime Database.
- Đổi cài đặt ở đâu thì tự lưu sau khoảng 1,5 giây. Máy khác đang mở cùng tài khoản tự nhận cài đặt mới.
- Mỗi giáo viên có vùng dữ liệu riêng. Người này không đọc, không sửa được dữ liệu của người kia (do Rules ở bước 5).
- Học sinh vào bằng QR như cũ, **không** đăng nhập.
- Không đăng nhập thì game chạy như trước, cài đặt chỉ lưu trong trình duyệt đó.
- Có những mục luôn riêng từng máy, không đồng bộ: địa chỉ Firebase, khoá web, mã phòng, link điện thoại, máy chủ PeerJS, chất lượng đồ hoạ. Âm thanh tự tải lên và thuyền tự chế của học sinh cũng ở trên máy/điện thoại đó.

## Bước 1. Mở đúng project

1. Vào https://console.firebase.google.com và đăng nhập bằng tài khoản Google đang sở hữu Firebase.
2. Bấm project **answer-clash-d5c2c**.

## Bước 2. Bật đăng nhập Google

1. Menu trái: **Build** > **Authentication**. Nếu thấy nút **Get started** thì bấm.
2. Tab **Sign-in method** > bấm **Google**.
3. Gạt **Enable**. Ở ô *Project support email* chọn email của Ken. Bấm **Save**.

## Bước 3. Cho phép trang web của game đăng nhập

1. Vẫn trong **Authentication**, tab **Settings** > **Authorized domains**.
2. Bấm **Add domain**, gõ `kraith-tc.github.io`, bấm **Add**.
   (`localhost` đã có sẵn, không cần thêm.)

Nếu bỏ bước này, khi đăng nhập game sẽ báo "địa chỉ web này chưa được phép".

## Bước 4. Lấy cấu hình web (Web API key)

1. Bấm bánh răng cạnh *Project Overview* > **Project settings** > tab **General**.
2. Kéo xuống **Your apps**.
   - Nếu đã có một app web (biểu tượng `</>`, ví dụ của Answer Clash): dùng lại, bấm vào nó.
   - Nếu chưa có: bấm biểu tượng `</>`, đặt tên `Answer Regatta`, **không** tick Firebase Hosting, bấm **Register app**.
3. Tìm khối `const firebaseConfig = { apiKey: "...", authDomain: "...", databaseURL: "...", ... }` và **copy cả khối**.

Khoá `apiKey` này không phải mật khẩu, có thể nằm trong link. Việc ai được đọc/ghi gì do Rules ở bước 5 quyết định.

## Bước 5. Dán Rules cho Realtime Database

1. Menu trái: **Build** > **Realtime Database** > tab **Rules**.
2. Mở file `firebase/database.rules.json` trong repo (đã kiểm bằng bộ giả lập Firebase thật) (hoặc copy khối bên dưới) và dán đè, bấm **Publish**.

```json
{
  "rules": {
    "rooms": { ".read": true, ".write": true },
    "regatta": {
      "rooms": { ".read": true, ".write": true },
      "users": {
        "$uid": {
          ".read": "auth != null && auth.uid === $uid",
          ".write": "auth != null && auth.uid === $uid",
          "settings": {
            ".validate": "newData.hasChildren(['meta', 'data'])",
            "meta": {
              "updatedAt": { ".validate": "newData.val() == now" },
              "by": { ".validate": "newData.isString() && newData.val().length < 40" },
              "$other": { ".validate": false }
            },
            "data": {
              "bank": { ".validate": "newData.isString() && newData.val().length < 600000" }
            },
            "$other": { ".validate": false }
          },
          "$other": { ".validate": false }
        }
      }
    }
  }
}
```

Ý nghĩa:
- `rooms` và `regatta/rooms`: phòng chơi, ai có mã phòng cũng vào được (giữ nguyên như trước, để học sinh không cần đăng nhập). Phần `rooms` này là của Answer Clash.
- `regatta/users/<uid>`: chỉ chính người đã đăng nhập có đúng `uid` đó mới đọc/ghi được.

**Lưu ý:** nếu Rules hiện tại của Ken có thêm phần riêng cho Answer Clash, **đừng xoá**. Chỉ thêm khối `"users": { ... }` vào trong `"regatta"` (nếu chưa có `"regatta"` thì thêm cả khối).

Muốn chỉ mình Ken dùng được (không cho người lạ có Google tạo vùng dữ liệu riêng), đổi hai dòng `.read` và `.write` thành:
`"auth != null && auth.uid === $uid && auth.token.email === 'email-cua-ken@gmail.com'"`
(thêm `|| auth.token.email === 'email-giao-vien-khac'` cho từng người được dùng).

## Bước 6. Dùng trong game

1. Mở https://kraith-tc.github.io/Regatta-Racing/ và bấm **Ctrl+F5**.
2. Bấm nút 👤 trên thanh trên (hoặc ⚙️ > **Tài khoản**).
3. Dán khối `firebaseConfig` vào ô *Dán cấu hình web Firebase*, bấm **Dùng cấu hình này** (ô địa chỉ Firebase, Web API key tự điền).
4. Bấm **Đăng nhập bằng Google**, chọn tài khoản. Khi thành công sẽ thấy dòng xanh `✓ tên (email) · đã lưu lúc ...` và nút 👤 thành 👤✓.

Lần đăng nhập đầu tiên trên máy chính: cài đặt hiện có trên máy được tải lên tài khoản.

## Bước 7. Máy khác

1. Trên máy chính: ⚙️ > **Tài khoản** > bấm **Copy setup link**.
2. Mở link đó trên máy khác (một lần). Link tự điền địa chỉ Firebase và khoá web.
3. Bấm **Đăng nhập bằng Google** với cùng tài khoản. Cài đặt và bộ câu hỏi tự tải về.

Máy đã có cài đặt riêng mà đăng nhập vào tài khoản đã có dữ liệu thì **cài đặt trên tài khoản thắng**, cài đặt cũ trên máy được cất ở mục `answerregatta_prefs_backup` của trình duyệt (nhờ trợ lý khôi phục nếu cần).

## Giáo viên khác dùng chung

Gửi họ link của trang web và cho họ làm **bước 7** (không cần vào Firebase Console). Họ đăng nhập bằng Google của họ và có vùng cài đặt riêng, không thấy gì của Ken.

## Gỡ rối nhanh

| Thấy gì | Cách xử lý |
|---|---|
| "Địa chỉ web này chưa được phép" | Làm lại bước 3 (đúng `kraith-tc.github.io`, không có `https://`) |
| "Chưa bật đăng nhập Google" | Làm lại bước 2 |
| "Cơ sở dữ liệu từ chối" | Rules chưa dán hoặc dán sai (bước 5), bấm Publish |
| "Trình duyệt chặn cửa sổ đăng nhập" | Cho phép pop-up của trang rồi bấm đăng nhập lại |
| "Web API key bị sai" | Copy lại `apiKey` ở bước 4 |
