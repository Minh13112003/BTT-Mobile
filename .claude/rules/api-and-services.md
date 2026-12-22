---
description: Quy tắc gọi API — services layer, axios interceptor, data fetching patterns
globs: ["**/*.ts", "**/*.tsx"]
alwaysApply: false
---

# API & Services

> ⚠️ Backend đang migrate dần từ NestJS sang **Laravel** (chạy song song). Xem chi tiết quy trình, axios instance riêng, trạng thái từng domain tại `.claude/rules/laravel-migration.md`.

## Nguyên tắc cơ bản

- **KHÔNG** gọi `axios` trực tiếp trong component hay hook.
- Tất cả call API phải đi qua `services/` — mỗi domain có file riêng.
- Import từ service tương ứng:
  ```tsx
  import { getNewestTours } from "@/services/tour";
  import { getBookingById } from "@/services/booking";
  ```

## API chatbot đặt tour (RN và Mini App)

- `ChatReply.language` là `en` nếu bot trả lời tiếng Anh, mặc định `vi`; giữ trường này trong tin nhắn để render thẻ tour, nút và form đúng ngôn ngữ.
- Bước số khách nhận các lựa chọn `sl:1,0,0` đến `sl:3,0,0` và `sl:custom`. Form gửi `sl:<adults>,<children>,0`, trẻ em bỏ trống mặc định 0, `action.note` tối đa 300 ký tự (tuỳ chọn sau cả nút nhanh lẫn tùy chọn). `action.label` dùng để trang quản trị hiện đúng lựa chọn.
- Bé sơ sinh hoặc yêu cầu đặc biệt ghi trong lưu ý để nhân viên xác nhận lại; số và giá tạm tính theo số khách khai báo.

## Cấu trúc services/

```
services/
  api/
    constants.ts     # Chuỗi endpoint — chỉ sửa ở đây khi đổi URL
    interceptor.ts   # Axios instance + interceptor
  auth.ts            # login, logout, register, forgotPassword, resetPassword
  user.ts            # getMe, updateProfile, changePassword, updateAvatar
  tour.ts            # getNewestTours, getHotTours, getPopularTours, getTourById, ...
  booking.ts         # getBookings, getBookingById, createBooking
  voucher.ts         # getVouchers, applyVoucher
  departure.ts       # getDeparturesByTour, getDepartureById
  notification.ts    # getNotifications, markRead, getUnreadCount
  pin.ts             # getPinStatus, setPin, verifyPin, changePin
  feedback.ts        # submitFeedback
  referral.ts        # getReferralStats
  news.ts            # getNews, getNewsById
  tips.ts            # getTravelTips, getTipById
```

## Axios Interceptor — hành vi quan trọng

File: `services/api/interceptor.ts`

- Tự động đính kèm `Authorization: Bearer <token>` vào mọi request.
- Khi nhận **401**: tự động gọi refresh token, rồi retry request gốc.
- Khi nhận **400**: KHÔNG retry, trả về lỗi bình thường.
- **PIN verify endpoint trả 400** (không phải 401) khi sai PIN — đây là cố ý để interceptor không nhầm là token hết hạn.

## Data Fetching Patterns

### Parallel fetch với allSettled

Dùng `Promise.allSettled` khi fetch nhiều endpoint cùng lúc. Lỗi một endpoint không làm hỏng cả màn hình:

```ts
const results = await Promise.allSettled([
  getNewestTours(1, 6),
  getHotTours(1, 5),
  getPopularTours(1, 5),
]);
const newest = results[0].status === "fulfilled" ? results[0].value?.data?.items ?? [] : [];
```

### Module-level cache

`hooks/useHomeTours.ts` dùng biến module-level `cachedSections` để giữ data giữa các lần navigate, tránh reload fullscreen khi quay về Home:

```ts
let cachedSections: HomeSections | null = null;

// Trong hook: chỉ fetch khi cache trống
useEffect(() => {
  if (cachedSections === null) load();
}, [load]);
```

Áp dụng pattern này cho các màn hình list khác nếu cần tốc độ navigate.

## Backend Chatbot (bttAI)

> Bật/tắt ở app RN bằng cờ `CHATBOT_ENABLED` trong `constants/features.ts` (đang bật từ 2026-10-29).

- Backend thứ 3 (FastAPI, repo `ChatBOT-BTT`, thư mục `D:\ChatBot`), địa chỉ trong `EXPO_PUBLIC_CHATBOT_URL` (Cloudflare Tunnel khi demo, đổi mỗi lần chạy lại → sửa `.env` + `npx expo start -c`).
- `services/chatbot.ts`: axios riêng (timeout 30s), gắn `Authorization: Bearer <accessToken>` đọc từ SecureStore **mỗi request**, **không** refresh token — chatbot gọi lại NestJS `GET /users/me` để xác thực. 401 → "Phiên đăng nhập đã hết hạn" (không tự đăng xuất).
- **Khi nào kèm thẻ tour** (`D:\ChatBot\rag.py`, 2026-11-03): câu hỏi quy trình/dịch vụ chung (`hoi_chung_ve_tour`) không nêu điểm đến/giá/thời gian → không kèm thẻ; hỏi cách đặt tour (`hoi_cach_dat_tour`) → câu viết sẵn `TRA_LOI_CACH_DAT_TOUR` (`rules.py`, không gọi Gemini, dẫn về đặt ngay trên app, không nhắc website/"gặp nhân viên"). Test: `tests/test_hoi_quy_trinh.py`.
- **Đợt khởi hành đã qua tự ẩn** (2026-11-03): dữ liệu Chroma (`tour_db`) chỉ đổi khi chạy `python sync_tours.py` (chưa có lịch tự động), nên mọi chỗ đọc tour phải qua `rag.tat_ca_luot_con_han()` — so ngày với hôm nay lúc trả lời, không đọc thẳng `_collection.get()`. Giá/số chỗ/tour mới vẫn chỉ cập nhật khi đồng bộ lại. Test: `tests/test_an_luot_da_qua.py`.
- **Tour gần đúng** (2026-11-03): không tour nào khớp đủ điều kiện cứng → `rag._tim_tour_gan_dung` nới dần (số ngày trước, dịp/tháng sau), **không bao giờ đổi điểm đến**, không nêu điểm đến thì giữ ít nhất 1 điều kiện; `main.tra_loi_gan_dung` trả câu viết sẵn "chưa có tour X nào … Bên mình có tour tương tự …" + thẻ tour, không gọi Gemini. Câu hỏi thủ tục ("… có cần visa không") không đi đường này. Test: `tests/test_tour_gan_dung.py`.
- Hợp đồng `POST /chat`, `DELETE /chat/{id}`, `GET /health`: `docs/COLLAB.md`. Câu chặn spam trả 200 như `reply`; app nhận biết bằng `LIMIT_PHRASES` trong `Chatbot_Context.tsx` (đổi chữ ở `database.py` thì phải đổi theo).
- **Nhân viên trả lời khách** (trang quản trị `D:\btt-chat-admin`, 2026-11-05): `getStaffUpdates` hỏi `GET /chat/updates` mỗi 5 giây khi khung chat đang mở, lưu `staffCursor` trong `chatbot:<userId>`; tin có `fromStaff` hiện nhãn "Nhân viên BenThanh Tourist". `POST /chat` trả `che_do: "STAFF"` và `reply` rỗng thì không vẽ bong bóng. Mini App làm y hệt trong `zalo-miniapp/src/context/ChatbotContext.tsx`. Bấm nút gửi kèm `action.label` để lịch sử bên trang quản trị đọc được khách đã chọn gì.
- **File trong chat**: `getStaffUpdates` luôn gửi `tep=1`, lưu `attachment` của tin nhân viên cùng lịch sử 3 ngày. App và Mini App hiển thị ảnh/PDF trong bong bóng; `sendChatAttachment` gửi multipart tới `/chat/attachment`. Chỉ nhận JPG/PNG/WebP tối đa 10 MB hoặc PDF tối đa 20 MB; lỗi API 400/413/429/503 hiện nguyên `message`. App chọn ảnh bằng `expo-image-picker`, Mini App dùng `chooseImage` của `zmp-sdk`.

## Thân nhân & hành khách khi đặt tour

> ⛔ **TẠM TẮT từ 2026-10-14** (chủ dự án chưa cần nhân thân/CCCD/hộ chiếu): phần thân nhân, hành khách, CCCD, hộ chiếu ở app đang **comment** (tìm "TẠM TẮT" trong `checkout.tsx`, `selfprofile.tsx`, `profile.tsx`, `detailTour.tsx`); backend không còn bắt buộc `guests`. Các mô tả dưới đây là thiết kế khi bật lại.

- `services/relative.ts` → NestJS `/relatives` (GET/POST/PATCH/DELETE). Tối đa 20 người/tài khoản, chống trùng bằng CCCD hoặc hộ chiếu (backend). Bảng `relatives`, `booking_guests` (migration `20261013000000_...`).
- `booking()` gửi thêm `guests[]` (đúng bằng người lớn + trẻ em + em bé; khách 1 = người đặt) và `saveToRelatives[]`. Backend **bắt buộc** `guests` với tour nguồn Laravel.
- Quy tắc: họ tên + ngày sinh mọi người; CCCD từ đủ 14 tuổi (tính tại ngày khởi hành); SĐT chỉ khách 1; **hộ chiếu + visa bắt buộc với tour nước ngoài**. Tour nước ngoài nhận biết qua đường dẫn ảnh Laravel chứa `/nuoc-ngoai/` (`isForeign` truyền từ `tour/[id].tsx` sang checkout; backend tự kiểm tra lại bằng `isForeignTourImage`).
- `GET /bookings/:id` trả thêm `guests[]` (chỉ ở chi tiết, không ở danh sách lịch sử). `detailTour.tsx` hiện bằng `components/guest/BookingGuestList.tsx` (số giấy tờ che bớt, bấm "Hiện giấy tờ" để xem); booking cũ không có dữ liệu thì ẩn cả thẻ.

## Số chỗ khi đặt tour nguồn Laravel (2026-10-26)

- `stock_qty` của benthanhtourist.com **không giảm** khi khách đặt qua app → số chỗ thật = `stock_qty` − tổng khách các đơn `source = LARAVEL` cùng `departureKey` đang `PENDING/CONFIRMED/PAID/ONGOING` (hủy/hoàn tiền/hoàn thành thì trả chỗ).
- NestJS `createLaravelBooking`: kiểm tra chỗ + áp voucher + tạo booking trong **1 transaction** có `pg_advisory_xact_lock(hashtext(departureKey))` → 2 người đặt cùng đợt cùng lúc chạy lần lượt, không bán quá chỗ. Voucher dùng-1-lần tắt bằng `updateMany where status=true` (2 đơn cùng voucher thì đơn sau bị từ chối).
- `GET /api/v1/bookings/laravel-seats?tourKey=&departureKey=` → `{ stockQty, bookedSeats, availableSeats }` (`null` = không giới hạn). `checkout.tsx` (RN + mini app) gọi khi mở màn và sau khi đặt lỗi; tổng người lớn + trẻ em + em bé **không vượt** số này (nút "+" mờ và khoá khi đủ, tự bớt khách nếu số chỗ thật về sau ít hơn).
- Chưa làm: trang chi tiết tour vẫn hiện `stock_qty` gốc ("Còn N chỗ") — chưa trừ đơn đã đặt.

## Nội dung thông báo (NestJS, mẫu chốt 2026-10-26 — bản tên rút gọn)

- Mẫu: `Kính gửi Quý khách, đơn đặt Tour du lịch Nhật Bản, ngày khởi hành 14/11/2026, đã được ghi nhận và đang chờ xác nhận. Nhân viên sẽ sớm liên hệ với bạn.` — luôn có lời chào (`GREETING`), tên tour **rút gọn** (không ghi đủ tên dài, không ngoặc kép) + ngày khởi hành có năm. Helper ở `src/modules/notifications/notification-text.ts`; thông báo mới phải dùng:
  - `tourShortName(name)`: phần trước dấu ":" (không có thì trước " - " đầu tiên), bỏ `(...)`, thêm "Tour" → "Du Lịch Nhật Bản (Mùa Thu): Tokyo - …" = "Tour du lịch Nhật Bản". Hai tour cùng điểm đến ra cùng tên — phân biệt bằng ngày (chủ dự án đồng ý).
  - `tourRef({ name, code, date })` = `Tour du lịch X, ngày khởi hành dd/mm/yyyy,` (có `date` thì kèm dấu phẩy đóng cụm) — đặt ngay sau lời chào hoặc sau "đơn đặt". Không tên → `Tour mã X`, không cả hai → `Tour của Quý khách`.
- Đổi trạng thái đơn: tiêu đề = trạng thái mới, nội dung `... đơn đặt <tourRef> <đã được xác nhận/...>. <việc cần biết>` (`STATUS_TEXT` trong `bookings.service.ts`). Đơn nguồn Laravel lấy tên/mã/ngày từ cột snapshot. Nhắc 7 ngày: `<tourRef> còn 7 ngày nữa.`; nhắc 1 ngày: `Tour du lịch X khởi hành ngày mai (dd/mm/yyyy).`
- App: nội dung thông báo cỡ 16 (`FONT_SIZE.card`), tối đa **4 dòng**, dài hơn có "Xem thêm ↓" (`notifications.tsx`; mini app clamp 4 dòng). Thông báo cũ trong DB giữ chữ cũ.

## Nhắc lịch trước ngày khởi hành

- NestJS `src/modules/bookings/departure-reminder.service.ts`: cron 08:00 giờ VN mỗi ngày, nhắc trước **7 ngày** và **1 ngày** cho đơn `CONFIRMED`/`PAID` (cả nguồn Laravel lẫn NestJS). Tạo thông báo loại `DEPARTURE_REMINDER` (migration `20261013100000_...`) + push qua `NotificationsService`; chống gửi trùng bằng `refId = id booking`, `refType = BOOKING_D7 | BOOKING_D1`.
- App: `notifications.tsx` — `refType` bắt đầu bằng `BOOKING` thì mở thẳng `/detailTour?id=<refId>` (khác `refType = "TOUR"` phải dò booking theo id tour).
- Chưa có nút "Thêm vào lịch điện thoại" (cần `expo-calendar` = module native, phải build lại app). Push trên iOS chưa thử được (chưa có tài khoản Apple Developer).

## Đặt tour qua chatbot (bttAI)

> ⛔ **TẠM TẮT từ 2026-10-14**: bước chọn thân nhân của chatbot đang tắt bằng cờ `DUNG_THAN_NHAN = False` trong `D:\ChatBot\dat_tour.py` (số người xong đi thẳng tới tóm tắt, `relative_ids` luôn `[]`, không nhắc hộ chiếu/visa). Đổi sang `True` để bật lại; mô tả về thân nhân bên dưới là thiết kế khi bật.

- Chatbot (`D:\ChatBot\dat_tour.py`) có luồng đặt tour dạng máy trạng thái (không qua Gemini): tìm tour → ngày khởi hành (chỉ 1 ngày thì chốt luôn; lấy **trực tiếp từ benthanhtourist.com**, không dùng dữ liệu Chroma vì có thể cũ) → số người lớn/trẻ em/em bé → chọn thân nhân (NestJS `/relatives`, bằng token của khách) → tổng tiền + "Đồng ý"/"Không đồng ý". Chatbot **không tự tạo booking**.
- Hợp đồng mở rộng của `POST /chat`: request thêm `action: { id, values? }` (nút bấm; không tính rate limit, không gọi AI); response thêm `choices[{id,label}]`, `multi` + `toi_da` (chọn nhiều người đi cùng), `checkout{tour_key, departure_key, departure_date, adults, children, infants, relative_ids}`.
- App: `ChatChoices` (trong `ChatMessageBubble.tsx`) hiện nút; `sendAction` ở `Chatbot_Context`; khi có `checkout`, `ChatbotHost.openCheckout` lấy lại tour (`getTourItemMapped`) rồi mở `/checkout` với tham số như nút "Đặt tour" ở trang tour + `adults/children/infants/relativeIds` để điền sẵn (`useCheckoutGuests(total, relativeIds)`). Khách tự kiểm tra và bấm "Đặt tour" (nhập PIN).
- Không bao giờ thu CCCD/hộ chiếu/visa trong chat; người mới nhập ở trang booking. Mini app Zalo **chưa port** luồng này (chat thường vẫn dùng được, không thấy nút).

## Voucher

- Cờ khả dụng là cột `vouchers.status` (true = còn dùng; false = tắt). `expiry` là chuỗi `DD/MM/YYYY`, còn dùng hết ngày hạn.
- Người dùng thường chỉ nhận voucher có `status = true` **và** chưa quá hạn (lọc ở `VouchersService.getAllVouchers`, hàm `isVoucherExpired` trong `src/modules/vouchers/voucher-expiry.ts`); đặt tour/dùng voucher với voucher tắt hoặc hết hạn bị từ chối. Admin vẫn thấy tất cả.
- `voucher-picker.tsx` chọn kiểu Grab: bấm để chọn, bấm lại để bỏ chọn.

## Loại tour (ô tròn ở Home / chip ở tab Du lịch)

- Chưa có API Laravel cho các loại này nên dữ liệu **set cứng trong DB NestJS**: `GET /tours/by-type?tourType=...`. Một tour thuộc **nhiều loại** → cột `tours.tourTypes` (mảng, `tourType` cũ chỉ là loại chính để tương thích). Client lọc bằng `item.tourTypes?.includes(...)`.
- 6 loại theo web: `TOUR OF THE YEAR 2026`, `TOUR CAO CẤP`, `TOUR MICE`, `TOUR MÙA THU - ĐÔNG`, `DU LỊCH XANH`, `TOUR ĐỘC LẠ` (`MODE_TOUR_TYPE` trong `constants/tourFilters.ts`). **MICE và DU LỊCH XANH cố ý để trống** (chưa có dữ liệu).
- Dữ liệu seed: `D:\E-Commerce\Backend\e-commerce\scripts\seed-tour-categories.js` (24 tour lấy từ benthanhtourist.com ngày 2026-10-12; xem trước bằng `node scripts/seed-tour-categories.js`, ghi bằng `--apply`; chạy lại được). Thêm tour/loại mới → sửa danh sách trong file đó. **Không dùng** `scripts/seed-tour-types.js` (gán loại ngẫu nhiên để test, đã lỗi thời).

## Backend NestJS

- Thư mục: `D:\E-Commerce\Backend\e-commerce`
- Module chính: `users`, `bookings`, `tours`, `departures`, `notifications`, `vouchers`, `news`, `travel-tips`, `feedbacks`, `referral`
- API prefix: `/api/v1/...`

## Giao diện Mobile động (2026-12-21)
- Trang chủ đọc cấu hình đã xuất bản từ GET /api/v1/app/appearance qua useMobileAppearance; tải lại khi focus, app trở lại foreground, kéo để làm mới. Logo mặc định và danh mục cũ là dự phòng.
- Danh mục động mở mobile-category theo hash website, dùng getToursByCategoryMapped và TourCard. Banner mở cùng danh mục. Zalo Mini App không áp dụng theo yêu cầu chủ dự án.

- Danh mục gốc được quản trị trực tiếp bằng sourceMode và ảnh builtin (dùng đúng require asset của Mobile). Tour thêm thủ công có tên/mã/link, hiển thị cùng tour lấy từ website, bấm mở trang tour qua Expo WebBrowser.

- Tour chọn từ API qua Admin có tourKey; danh mục tải chi tiết tour theo key và dùng TourCard, chống trùng với danh mục website. Các tour cũ chỉ có link vẫn mở website. Logo/biểu tượng/banner động dùng expo-image cachePolicy memory-disk.
