# Plan: QR ClubHub và Android App Links

## Phạm vi đã chốt

- Mobile scanner chấp nhận hai URL sạch:
  - `https://fptux-clubhub-ui.pages.dev/club/<id>` → mobile `/club/[id]`.
  - `https://fptux-clubhub-ui.pages.dev/activity/<id>` → mobile `/event/[id]`.
- Giữ hai luồng QR trong scanner: QR public URL và QR điểm danh hiện tại.
- Chỉ triển khai Android App Links; chưa triển khai iOS Universal Links.
- App chưa cài: URL tiếp tục mở website.
- App chưa đăng nhập: chuyển tới login, sau đăng nhập quay lại đúng club/event.
- Chỉ nhận URL sạch, từ chối query/hash/path dư, host khác, HTTP và ID không hợp lệ.

## Triển khai

1. Chuẩn hóa parser public URL trong `src/services/attendanceQr.ts`, tách rõ public QR với attendance QR.
2. Cập nhật `src/app/(tabs)/scan.tsx` để public URL mở đúng club/event, QR attendance vẫn check-in; payload khác bị từ chối.
3. Cấu hình Android intent filters/deep-link mapping trong `app.config.js` và Expo Router; không chỉnh `android/` trực tiếp.
4. Kiểm tra và bổ sung flow deep link qua AuthProvider: giữ destination khi chưa đăng nhập, trả lại route sau login.
5. Website giữ các route `/club/:clubId` và `/activity/:activityId`, tiếp tục là fallback khi app chưa cài.
6. Thêm `public/.well-known/assetlinks.json` với package Android và fingerprint được cấu hình qua biến môi trường hoặc placeholder rõ ràng; không giả tạo fingerprint production.
7. Bổ sung test parser/share URL và chạy build/test hai repo.

## Verification

- `npm exec -- tsc --noEmit` và `npx expo lint` trong mobile.
- Test URL hợp lệ/không hợp lệ, QR attendance, query/hash/path dư.
- `npm test` và `npm run build` trong website.
- Android development/EAS build: `adb shell am start -a android.intent.action.VIEW -d <url>` cho club/activity.
- Kiểm tra cold start, warm start, app chưa đăng nhập và app chưa cài.
