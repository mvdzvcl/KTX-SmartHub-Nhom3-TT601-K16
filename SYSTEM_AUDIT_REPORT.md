# BÁO CÁO KIỂM TOÁN, BẢO MẬT & KIỂM THỬ HỆ THỐNG — KTX SmartHub

- **Dự án:** KTX SmartHub (Đề tài số 3 · Nhóm 3 · Lớp TT601-K16 · CTECH)
- **Đường dẫn repository:** `C:\Users\Minh Vũ\.gemini\antigravity\scratch\KTX-SmartHub-Nhom3-TT601-K16`
- **Commit nền (HEAD):** `3207687` (`feat(auth): unify login screen with register and forgot-password flows`)
- **Supabase Project Ref:** `ggpgslyjadrpofyhtrfk` *(chỉ đọc + migration không phá hủy; không đọc/in giá trị `.env.local`, khóa bí mật, JWT hay mật khẩu)*
- **Ngày thực hiện:** `30/12/2026`
- **Người tổng hợp & xác minh độc lập:** Verifier Agent (dựa trên kết quả sửa đổi từ `security-db`, `core-logic`, `frontend-qa`, `test-engineer`, kiểm tra DB trực tiếp từ `coordinator` và toàn bộ bước chạy xác minh độc lập)

> [!IMPORTANT]
> **Kết luận nhanh:** Toàn bộ luồng code, kiểm tra kiểu TypeScript (`tsc`), bộ kiểm thử tự động (`90/90` Vitest `5.1.2`), **`npm audit` (`0` lỗ hổng cả prod lẫn dev)**, cả 3 bản build Vite `6.4.6` (`dist/`, `dist-student/`, `dist-admin/`), kiểm tra bundle secrets, HTTP Security Headers, **2 bản APK Android mới nhất (`v2.3.1`, `versionCode 6`, đã tắt `allowBackup` và `usesCleartextTraffic`)**, và kiểm thử trình duyệt ẩn danh đều **đạt**. Tuy nhiên, hệ thống **chưa sẵn sàng triển khai Production thực tế** có dữ liệu cá nhân (PII) và thanh toán thật vì còn các đánh đổi bảo mật của chế độ Demo (policy `anon` đọc PII và ghi 8 bảng, mật khẩu demo tĩnh `sv2026@demo`, thanh toán VietQR phía client, APK đang ký debug keystore). Xem chi tiết tại Mục 6 và Mục 7.

---

## 1. Danh sách chức năng đã kiểm tra

| Nhóm chức năng | Phạm vi kiểm tra | Phương thức xác minh |
| --- | --- | --- |
| **Xác thực & RBAC** | Màn hình đăng nhập hợp nhất (`loginUnified`), Đăng ký (`registerAccount`), Quên/Khôi phục mật khẩu (`requestPasswordReset`, `updateUserPassword`), đăng xuất, lưu phiên JWT, lọc vai trò `localStorage` (`sanitizeUserRole`), tách quyền Admin (`public.admin_users` RLS) và Sinh viên, chặn cổng Sinh viên nhận JWT/vai trò Admin, từ chối mật khẩu sai `HTTP 400` | Code audit + Vitest (`tests/supabaseClient.test.ts`, `tests/dormValidation.test.ts`) + Headless Chrome CDP thực tế |
| **Quản lý Sinh viên (CRUD)** | Kiểm tra trường rỗng, trùng `studentCode`, trùng `cccd`, định dạng email/SĐT Việt Nam/CCCD/ngày sinh, trả phòng (check-out), xóa sinh viên đang đăng nhập, phân trang `StudentsPage` khi lọc/xóa | Code audit + Vitest (`tests/dormValidation.test.ts`) |
| **Tòa nhà / Phòng / Giường** | Mã tòa/phòng duy nhất, sức chứa `>= 1`, không thu nhỏ sức chứa dưới số người đang ở, tính trạng thái `available` / `almost_full` / `full` / `maintenance`, không gán phòng bảo trì hoặc vượt sức chứa | Code audit + Vitest (`tests/dormValidation.test.ts`) |
| **Đăng ký / Nhận phòng / Chuyển / Trả phòng** | Duyệt đơn (`approveRegistration`) idempotent, kiểm tra số tháng, ngăn gán trùng sinh viên, ngăn race-condition từ stale closure bằng `dataRef` + re-check trong updater | Code audit + Vitest (`tests/dormValidation.test.ts`) |
| **Hợp đồng lưu trú** | Ngăn trùng hợp đồng `active`, gia hạn kẹp cuối tháng / năm nhuận (`addMonthsClamped`), cấm gia hạn hợp đồng `terminated`, thanh lý idempotent | Code audit + Vitest (`tests/dormValidation.test.ts`) |
| **Điện nước, Hóa đơn & VietQR** | Chặn `curr < prev`, số âm/`NaN`/`Infinity`, sai định dạng `YYYY-MM`, ghi đè chỉ số đã lập hóa đơn, chặn trùng hóa đơn `(roomId, month)`, kiểm tra toán học `room + electric + water + service`, chặn thanh toán trùng (`markInvoicePaid` idempotent), VietQR payload cục bộ (EMVCo) | Code audit + Vitest (`tests/dormValidation.test.ts`) + Kiểm tra trực quan trang Hóa đơn SV |
| **Vận hành & Đời sống SV** | Báo hỏng CSVC, vi phạm nội quy (`fineAmount >= 0`), thông báo, điểm danh cổng NFC/QR, xin về muộn/khách thăm, máy giặt & đặt tiện ích (quyền sở hữu + chống âm slot), chợ nội bộ, ghi chú phòng, giới hạn IoT (`acTemp` 16–32°C) | Code audit + Vitest (`tests/dormValidation.test.ts`) + Trình duyệt thực tế (Cổng SV) |
| **Báo cáo & Xuất CSV** | `adminReports.ts` trên mảng rỗng/`NaN`/`Infinity`/phí âm, in biên lai A4 (`ReportsPage`), chống CSV Formula Injection (OWASP CWE-1236) và làm sạch tên file trong `exportCsv.ts` | Code audit + Vitest (`tests/adminReports.test.ts`, `tests/exportCsv.test.ts`) |
| **Cơ sở dữ liệu & Đồng bộ Supabase** | `supabaseClient.ts` (validate URL/SSRF/secret key/redirectTo/error redaction), `dormRepository.ts` (diff/map 19 bảng dữ liệu, fallback bảng tùy chọn, sanitize số), `DatabaseModal.tsx` (guard `isAdmin`), `supabase/schema.sql` & migration không phá hủy, advisor & integrity check trực tiếp trên `ggpgslyjadrpofyhtrfk` | Code audit + Vitest (mocked client) + Kiểm tra chỉ đọc & migration không phá hủy trên Supabase live |
| **Bảo mật Web, Header & Bundle** | OWASP Top 10, CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `HSTS`, `.gitignore`, `.env.example`, quét lịch sử Git, quét bundle `dist*`, `npm audit` | Static test + `Invoke-WebRequest` trên `http://127.0.0.1:4187/` + Node bundle JWT claim audit |
| **UI/UX, Responsive, A11y & 3D** | Desktop `1440×900`, Laptop `1280×800`, Tablet `768×1024`, Mobile `390×844`, Light/Dark theme, không có `"cư dân"`, không lộ `"Supabase"` trong UI Sinh viên, không còn Tailwind v3 class lỗi, dọn timer/WebGL/listener, kiểm tra `DormKeycard` & `AdminMobileCockpit`, `StudentMobileAppView` | Code audit + Static test + Headless Chrome CDP & kiểm tra ảnh chụp màn hình |
| **Cấu hình Android / Capacitor** | Đọc kiểm tra (read-only) `AndroidManifest.xml`, `capacitor.config.ts`, `config.xml`, `file_paths.xml`, ngày build của 3 file `.apk` tại thư mục gốc | Read-only audit |

---

## 2. Danh sách lỗi và nguyên nhân

### 2.1. Các lỗi ĐÃ PHÁT HIỆN VÀ ĐÃ SỬA

| ID | Mức độ | Khu vực / File | Mô tả lỗi | Nguyên nhân gốc | Cách khắc phục |
| --- | --- | --- | --- | --- | --- |
| **B-01** | **Critical** | `src/context/DormContext.tsx` (`saveUtilityReading`) | Chấp nhận chỉ số điện/nước `curr < prev`, số âm/`NaN`/`Infinity`, sai `YYYY-MM`, phòng không tồn tại và cho ghi đè chỉ số đã `billed`. | Thiếu lớp kiểm tra dữ liệu đầu vào trước khi ghi state và đồng bộ. | Tách và áp dụng `validateUtilityReadingInput` trong `src/utils/dormValidation.ts`. |
| **B-02** | **Critical** | `src/context/DormContext.tsx` (`generateInvoiceFromReading`, `generateAllInvoicesForMonth`, `buildInvoiceForReading`) | Có thể tạo hóa đơn trùng `(roomId, month)`, tính toán không chặn `NaN`/số âm và cập nhật `createdCount` bên trong React updater (không thuần khiết). | Chỉ kiểm tra cờ `reading.billed` trên closure cũ; thiếu kiểm tra trùng `(roomId, month)`. | Thêm `calculateInvoiceBreakdown`, `hasDuplicateInvoiceForRoomMonth`, `generateUniqueCode`, kết hợp `dataRef` và re-check bên trong updater thuần khiết. |
| **B-03** | **High** | `src/utils/exportCsv.ts` | Lỗ hổng **CSV Formula Injection** (CWE-1236) khi xuất ô bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` (hoặc khoảng trắng + ký tự công thức); tên file xuất chưa được làm sạch. | `escapeCsvCell` chỉ quote dấu `,`, `"`, xuống dòng mà không vô hiệu hóa tiền tố công thức. | Thêm tiền tố `'` cho chuỗi nguy hiểm, kiểm tra số hữu hạn, làm sạch tên file (`sanitizeCsvFilename`), export `escapeCsvCell` và `buildCsvContent`. |
| **B-04** | **High** | `src/lib/supabaseClient.ts` | Cho phép URL `http://` thuần, host metadata/link-local, URL có userinfo/query/hash; không chặn `service_role`/`sb_secret_`/`sbp_` lưu vào `localStorage`; thiếu `sanitizeRedirectTo`; nuốt lỗi `adminRoleError` khi đăng nhập hợp nhất. | Kiểm tra URL quá lỏng (`http:` hoặc `https:`), thiếu kiểm tra loại khóa và lỗi mạng/DB được xử lý fail-open. | Siết `isValidSupabaseUrl`, thêm `isLikelyServiceRoleKey`, `sanitizeRedirectTo`, `sanitizeSupabaseError`, fail-closed khi `adminRoleError` xảy ra. |
| **B-05** | **High** | `src/context/DormContext.tsx` (`loadInitialState`) | Khi `ACTIVE_PORTAL_MODE === 'all'`, dữ liệu `localStorage` bị sửa thủ công sang vai trò không hợp lệ (ví dụ `'superadmin'`) có thể lọt qua. | Chỉ chặn `rawUser.role === 'admin'`, không kiểm tra theo allowlist. | Dùng `sanitizeUserRole(rawUser, ACTIVE_PORTAL_MODE)` để chỉ giữ vai trò hợp lệ. |
| **B-06** | **High** | `src/context/DormContext.tsx` (`currentStudent`) | Tự động fallback về `data.students[0]` nếu tài khoản Supabase đã đăng nhập không gắn `studentId` (nguy cơ lộ hồ sơ, CCCD, hóa đơn của sinh viên khác). | Dùng `?? data.students[0]` để tiện demo. | Chỉ khớp theo `user.studentId` hoặc email không phân biệt hoa thường; nếu không có thì trả `null`. |
| **B-07** | **High** | `src/context/DormContext.tsx` (Phòng, Đăng ký, Hợp đồng, Thanh toán, Tiện ích) | Race-condition từ stale closure có thể vượt sức chứa phòng, duyệt đơn trùng, thanh toán hóa đơn 2 lần (cộng dồn `revenueHistory`), hồi sinh hợp đồng `terminated`, hủy máy giặt của sinh viên khác hoặc âm slot tiện ích. | Kiểm tra điều kiện chỉ dựa trên state closure bên ngoài thay vì `dataRef` + re-check trong `setPersisted(prev => ...)`. | Bổ sung các hàm thuần `validateRoomAssignment`, `canApproveRegistration`, `canRenewContract`, `canMarkInvoicePaid`, `canToggleLaundryMachine`, `canToggleFacilityBooking`, kiểm tra kép ở `dataRef` và updater. |
| **B-08** | **High** | `src/context/DormContext.tsx` (`addStudent`, `updateStudent`, `addBuilding`, `addRoom`) | Thiếu kiểm tra trùng `studentCode`, `cccd`, `building.code`, `room.code`, định dạng email/SĐT/CCCD/ngày sinh, tầng/sức chứa/giá và gán vào phòng `maintenance`/đầy. | Tin tưởng dữ liệu đầu vào từ form mà không có validator dùng chung. | Bổ sung `validateStudentInput`, `validateBuildingInput`, `validateRoomInput`, `canResizeRoomCapacity`. |
| **B-09** | **High** | `src/pages/ReportsPage.tsx:2754` | Bản xem trước biên lai A4 thiếu class `.print-invoice-area`, khiến `window.print()` ra trang trắng do quy tắc `@media print` trong `src/index.css`. | Mất đồng bộ class giữa CSS in và JSX preview. | Thêm `print-invoice-area` và reset border/padding/shadow khi in (`print:*`). |
| **B-10** | **High** | `src/pages/StudentsPage.tsx`, `src/components/ui/index.tsx` | Sau khi lọc hoặc xóa làm giảm số trang, `studentPage` / `contractPage` không được kẹp trong `[1, totalPages]`, dẫn tới bảng rỗng dù `totalItems > 0`. | Không clamp trang hiện tại trước khi `slice()`. | Clamp cả trong `StudentsPage.tsx` (`safeStudentPage`, `safeContractPage`) và bên trong `<Pagination />`. |
| **B-11** | **Medium** | `vite.config.ts`, `vercel.json`, `public/_headers`, `index.html` | Thiếu HTTP Security Headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `HSTS`) và chưa tắt `build.sourcemap`. | Chưa cấu hình header bảo mật cho dev/preview/production hosting. | Thêm header bảo mật cho dev/preview (`vite.config.ts`), tạo `vercel.json` và `public/_headers` (kèm HSTS + `upgrade-insecure-requests` + cache bất biến `/assets/*`), meta `referrer` ở `index.html`, `build.sourcemap: false`. |
| **B-12** | **Medium** | `src/components/database/DatabaseModal.tsx` | Modal được render toàn cục trong `App.tsx` không có guard `isAdmin` bên trong; ghi sai `"12 bảng"`; placeholder lộ tiền tố JWT `eyJhbGciOi...`; rò rỉ `setTimeout` sao chép. | Thiếu phòng thủ theo chiều sâu (defense-in-depth) và copy cũ chưa cập nhật theo schema mới. | Thêm guard `isAdmin`, xóa `keyInput` khi đóng/không phải admin, kiểm tra HTTPS + secret key, đổi sang `${SUPABASE_TABLES.length} tables + admin_users`, bỏ placeholder JWT, dọn timer khi unmount. |
| **B-13** | **Medium** | `src/services/dormRepository.ts` | Trả nguyên thông điệp lỗi DB/PostgREST có thể lộ dữ liệu nhạy cảm; nuốt im lặng lỗi khi đọc bảng tùy chọn v2; ép kiểu `Number()` chưa chặn `NaN`/âm. | Thiếu lớp chuẩn hóa lỗi và phân biệt lỗi thiếu bảng với lỗi truy vấn thật. | Thêm `sanitizeDbError`, `isMissingTableDbError`, `readOptionalTable`, `toFiniteNumber`, `toNonNegativeNumber`. |
| **B-14** | **Medium** | `supabase/schema.sql` & Supabase live `ggpgslyjadrpofyhtrfk` | Thiếu FK trên 10 bảng con, thiếu `CHECK` miền giá trị trên 8 bảng, thiếu index FK/lookup; `public.is_admin()` thiếu `pg_catalog` và `REVOKE ... FROM PUBLIC, anon`; policy `admin_users_select_self` gặp cảnh báo `auth_rls_initplan`. | Schema demo phát triển nhanh qua nhiều phiên bản chưa siết ràng buộc và tối ưu advisor. | Cập nhật `schema.sql`, tạo `supabase/migrations/20261230_security_hardening_indexes_checks.sql` (`IF NOT EXISTS`, `NOT VALID`), và coordinator đã áp dụng trực tiếp `security_hardening_indexes_checks_and_initplan` lên live DB (không xóa/sửa dòng dữ liệu nào). |
| **B-15** | **Medium** | `src/components/student/AnimeV5Kit.tsx:91` & `Student3DCampusModel.tsx:399` | `AnimeScrambleCode` ghi vào `innerHTML` (sink DOM XSS tiềm ẩn); `Student3DCampusModel` dùng `container.innerHTML = ''` (kích hoạt cảnh báo SAST). | Sử dụng `innerHTML` thay vì `textContent` / `replaceChildren()`. | Chuyển sang `textContent` trong `AnimeV5Kit.tsx` và `container.replaceChildren()` trong `Student3DCampusModel.tsx`. |
| **B-16** | **Medium** | 9 file UI Tailwind v3 | Các class opacity/spacing không ngoặc vuông (`/12`, `/18`, `/22`, `/28`, `/82`, `/88`, `/92`, `h-13`) không hợp lệ trong Tailwind v3.4 nên âm thầm không sinh CSS. | Dùng cú pháp giống Tailwind v4 trong dự án Tailwind v3.4.15. | Đổi toàn bộ sang cú pháp ngoặc vuông (`/[0.12]`, `h-[52px]`, ...); kiểm tra tĩnh còn `0` vi phạm. |
| **B-17** | **Medium** | `src/components/admin/AdminMobileCockpit.tsx` | Chip `"Hóa đơn quá hạn"` bị cắt cụt trên màn hình 390px; cột sparkbar `"Xu hướng thu 6 tháng"` thiếu `h-full justify-end` làm sập chiều cao `%`. | Thiếu chiều cao tường minh trên flex container và lạm dụng `truncate`. | Bỏ `truncate`, thêm `leading-tight`, đặt `h-full justify-end` + track `flex-1 w-full items-end`. |
| **B-18** | **Medium** | `src/components/ui/DormKeycard.tsx` | `Ngày sinh` trên Thẻ Sinh viên bị cắt thành `14/03/20..` ở độ phân giải `1280×800`. | Chia 3 cột đều nhau không đủ rộng cho `DD/MM/YYYY`. | Chỉnh lưới `grid-cols-[1.06fr_1.24fr_0.7fr]`, `whitespace-nowrap`, `text-[9.5px] sm:text-[10px]`. Đã xác minh trực quan hiển thị trọn `14/03/2005` trên `1280×800`. |
| **B-19** | **Medium** | `src/pages/BillingPage.tsx`, `src/pages/StudentCampusPage.tsx`, `src/pages/LoginPage.tsx` | `BillingPage` thiếu kiểm tra `Number.isFinite(n) && n >= 0` cho chỉ số/đơn giá; nút footer tạo bài viết trong `StudentCampusPage` chưa nối form + chưa báo lỗi tiêu đề trắng; `LoginPage` thiếu guard chống submit đúp bằng phím Enter. | Thiếu validation/guard ở tầng form UI. | Bổ sung validation, nối `type="submit" form="campus-post-form"`, thêm `postError`, thêm `if (isSubmitting) return;` và `autoComplete` theo `authMode`. |
| **B-20** | **Medium** | `DormContext.tsx`, `adminReports.ts`, `format.ts`, `nativeAndroid.ts` | Lỗi tràn ngày cuối tháng (`2026-01-31` + 1 tháng → `2026-03-03`), sinh mã tuần tự theo `.length + 1` gây trùng `UNIQUE`, `loadInitialState` chỉ check `Array.isArray` cho 3/19 bảng, `format.ts` chấp nhận ngày/tháng vô lý (`2026-02-31`, `2026-13`), `adminReports.ts` thiếu guard `NaN`/chuỗi rỗng, race condition hủy listener trong `nativeAndroid.ts`. | Thiếu hàm tiện ích chuẩn hóa và xử lý biên. | Thêm `addMonthsClamped`, `generateUniqueCode`, `safeArray` cho cả 19 bảng, kiểm tra `isValidIsoDate` / `1..12` / `-0`, guard `adminReports.ts`, cờ `disposed` + cleanup idempotent ở `nativeAndroid.ts`. |
| **B-21** | **Low** | `StudentProfileHub.tsx`, `ui/index.tsx`, `index.css`, timer cleanup | Toast sao chép hiện toàn bộ CCCD; `<Modal />` thiếu `aria-labelledby`; `<ToastContainer />` đè lên `MobileBottomNav`; lặp `@media (prefers-reduced-motion: reduce)`; thiếu `clearTimeout` khi unmount ở 8 file (`DormContext` + 7 component/page). | Thiếu chuẩn A11y và cleanup tài nguyên React. | Che CCCD thành `****XXXX`, thêm `useId()` + `aria-labelledby`, dời toast lên `bottom-24 md:bottom-6`, gộp media query, dọn sạch toàn bộ timer bằng ref/Map. |
| **B-22** | **High** | `package.json`, `package-lock.json` (`vite`, `postcss`, `vitest`, `esbuild`, `tar`) | `npm audit` phát hiện **7 lỗ hổng `devDependencies`** (`3 critical`, `1 high`, `2 moderate`, `1 low` — `vite <=6.4.5`, `vitest 0.0.95–4.1.10`, `tinypool <=2.1.1`, `postcss <=8.5.22`, `esbuild <=0.24.2`, `@vitest/mocker <=4.1.11`, `tar 8.2.0–8.2.1`). | Phiên bản tooling build/test cũ và bản `vitest@3.2.7` mới thêm ban đầu. | Nâng cấp `vite` `5.4.11` → `6.4.6`, `@vitejs/plugin-react` `4.3.3` → `4.7.0`, `postcss` `8.4.49` → `8.5.35`, `vitest` `3.2.7` → `5.1.2` (bỏ `tinypool`), `esbuild` `0.21.5` → `0.25.12`, `tar` `8.2.1` → `8.2.3`. **`npm audit` hiện tại: `0` lỗ hổng**. |
| **B-23** | **Medium** | `android/app/src/main/AndroidManifest.xml`, `android/app/build.gradle` & APK | `android:allowBackup="true"` có thể sao lưu WebView `localStorage`; chưa đặt tường minh `android:usesCleartextTraffic="false"`; APK cũ tại thư mục gốc (`v2.3`, `versionCode 5`) chưa chứa các bản vá bảo mật mới. | Cấu hình mặc định của Capacitor Android chưa siết cờ bảo mật và chưa rebuild sau khi vá web. | Đặt `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, nâng `versionCode 5` → `6`, `versionName "2.3"` → `"2.3.1"`, và rebuild lại cả `KTX-SmartHub-Student.apk` lẫn `KTX-SmartHub-Admin.apk`. |

### 2.2. Các vấn đề TỒN TẠI (chưa sửa trong đợt này do ràng buộc Demo / phạm vi Read-only)

| ID | Mức độ | Khu vực | Mô tả & Nguyên nhân |
| --- | --- | --- | --- |
| **R-01** | **Critical** *(nếu lên Production)* | `supabase/schema.sql` (RLS) | Policy `public_read_*` cho `anon` đọc toàn bộ bảng PII (`students`, `registrations`, `contracts`, `invoices`, `violations`, `pass_requests`, `market_posts`) để giữ trải nghiệm Cổng Sinh viên demo. |
| **R-02** | **High** *(nếu lên Production)* | `supabase/schema.sql` (RLS) | Policy `student_demo_insert/update_*` cho `anon` thêm/sửa 8 bảng (`maintenance_requests`, `pass_requests`, `gate_checkins`, `facility_bookings`, `laundry_machines`, `market_posts`, `room_notes`, `room_iot_states`) — kẻ tấn công ẩn danh có thể spam hoặc tự đổi trạng thái duyệt qua REST API. |
| **R-03** | **High** | `src/context/DormContext.tsx:842` | Mật khẩu demo sinh viên tĩnh `sv2026@demo` phía client cho phép đăng nhập giả danh bất kỳ sinh viên mẫu nào mà không qua Supabase Auth. *(Giữ nguyên để không phá vỡ luồng demo hiện tại.)* |
| **R-05** | **High** | Lịch sử Git (`fdf91dd`, `f23594b`) | Các commit cũ vẫn lưu chuỗi thông tin demo cũ `ktx2026` và `DEMO_ADMIN_USER` trong lịch sử Git (không còn trong working tree hay bản build hiện tại). |
| **R-06** | **Medium** | `android/app/src/main/res/xml/config.xml`, `file_paths.xml`, ký debug keystore & APK legacy | `config.xml` / `file_paths.xml` còn quyền rộng; 2 file APK mới (`v2.3.1`) được ký bằng debug keystore (`assembleStudentDebug`/`assembleAdminDebug`) thay vì release keystore Production; file APK cũ `KTX-SmartHub-TT601-K16.apk` (`26/12/2026`) là bản đơn cũ chưa được xóa/rebuild. |
| **R-07** | **Medium** | Supabase Auth / Payments / Rate Limiting | Chưa có rate limiting riêng ngoài mặc định Supabase Auth; chưa bật `auth_leaked_password_protection` trên Dashboard; thanh toán VietQR chỉ đối soát phía client (`markInvoicePaid`) chứ chưa có webhook ngân hàng. |
| **R-08** | **Low** | Các điểm nhỏ UI/code/3D/schema | (a) `THREE.WARNING: Multiple instances of Three.js`, `THREE.Clock` và `PCFSoftShadowMap` deprecated trong console; (b) `supabase/schema.sql:463-483` bị lặp khối comment cảnh báo Production với dòng `394-414`; (c) `dist-student` nhúng `schema.sql` qua `?raw` dù Student không mở `DatabaseModal`; (d) `useLandingDormData.ts:201` dùng `cccd` giả cố định `'001207019999'`; (e) `DormKeycard` nhãn `Hệ Đào tạo` bị cắt `"Cao Đẳng..."` và mobile header `390px` cắt `"Tr..."`; (f) `AboutPage.tsx:393` có nhánh code không thể tới; (g) ngày tham chiếu cố định `2026-12-24`/`25/12/2026` ở `StudentBillingInsights`/`ReportsPage`; (h) `OperationsPage.tsx:439` mặc định `students[0]`; (i) hiển thị SĐT bạn cùng phòng/người đăng chợ cần quyết định nghiệp vụ có che hay không; (j) `authenticated_security_definer_function_executable` (kỳ vọng cho `is_admin()`) và 28 `unused_index` INFO trên tập dữ liệu nhỏ. |

---

## 3. Phân loại mức độ (`Critical`, `High`, `Medium`, `Low`)

| Mức độ | Ý nghĩa | Đã sửa trong đợt này | Còn tồn tại (chờ quyết định / Production) |
| --- | --- | :---: | :---: |
| **Critical** | Lỗi phá vỡ toàn vẹn tài chính/dữ liệu nghiêm trọng hoặc lộ toàn bộ PII trong môi trường thật | 2 (`B-01`, `B-02`) | 1 (`R-01` — chính sách đọc PII demo) |
| **High** | Rủi ro bảo mật/RBAC/XSS/injection/race-condition/CVE lớn hoặc hỏng luồng chính | 9 (`B-03` → `B-10`, `B-22`) | 3 (`R-02`, `R-03`, `R-05` *git history*) |
| **Medium** | Thiếu hardening, security headers, validation phụ, lỗi hiển thị responsive rõ rệt | 11 (`B-11` → `B-20`, `B-23`) | 2 (`R-06`, `R-07`) |
| **Low** | Lỗi thẩm mỹ, A11y nhỏ, dọn timer/cảnh báo deprecated, code chết, comment trùng | 1 nhóm (`B-21`) | 1 nhóm (`R-08`: 10 ý nhỏ) |

---

## 4. Các file đã chỉnh sửa

### 4.1. File mã nguồn & cấu hình đã sửa (`35` file tracked — khớp `git diff --shortstat`)

- **Bảo mật, DB, Android & Build:**
  - `android/app/src/main/AndroidManifest.xml` (`allowBackup="false"`, `usesCleartextTraffic="false"`)
  - `android/app/build.gradle` (`versionCode 6`, `versionName "2.3.1"`)
  - `index.html`
  - `vite.config.ts`
  - `src/lib/supabaseClient.ts`
  - `src/services/dormRepository.ts`
  - `src/components/database/DatabaseModal.tsx`
  - `supabase/schema.sql`
  - `package.json` (thêm `"test": "vitest run"` và nâng `vite ^6.4.6`, `@vitejs/plugin-react ^4.7.0`, `postcss ^8.5.35`, `vitest ^5.1.2`)
  - `package-lock.json` (cập nhật đồng bộ `esbuild 0.25.12`, `tar 8.2.3`, bỏ `tinypool`)
- **Nghiệp vụ cốt lõi & Tiện ích:**
  - `src/context/DormContext.tsx` (tích hợp validator, `dataRef`, idempotency, cleanup timer)
  - `src/utils/exportCsv.ts`
  - `src/utils/adminReports.ts`
  - `src/utils/format.ts`
  - `src/utils/nativeAndroid.ts`
- **Giao diện, Responsive, A11y & Client Security:**
  - `src/components/admin/AdminMobileCockpit.tsx`
  - `src/components/layout/Header.tsx`
  - `src/components/layout/MobileBottomNav.tsx`
  - `src/components/student/AnimeV5Kit.tsx`
  - `src/components/student/Student3DCampusModel.tsx`
  - `src/components/student/StudentAssistantWidget.tsx`
  - `src/components/student/StudentDashboardView.tsx`
  - `src/components/student/StudentFloatingDock.tsx`
  - `src/components/student/StudentFx.tsx`
  - `src/components/student/StudentProfileHub.tsx`
  - `src/components/student/StudentRoomsExperience.tsx`
  - `src/components/ui/DormKeycard.tsx`
  - `src/components/ui/index.tsx`
  - `src/index.css`
  - `src/pages/BillingPage.tsx`
  - `src/pages/LoginPage.tsx`
  - `src/pages/ReportsPage.tsx`
  - `src/pages/StudentCampusPage.tsx`
  - `src/pages/StudentsPage.tsx`
  - `src/pages/landing/LandingLumina.tsx`

**Tổng cộng `git diff --shortstat`:** `35 files changed, 2835 insertions(+), 1213 deletions(-)` (không có file nào ngoài phạm vi phân công).

### 4.2. File mới được thêm

- `src/utils/dormValidation.ts` — Bộ hàm kiểm tra/tính toán thuần khiết dùng chung cho `DormContext` và unit test.
- `supabase/migrations/20261230_security_hardening_indexes_checks.sql` — Migration idempotent không phá hủy (index, `is_admin()`, `admin_users_select_self`, `CHECK`/`FK NOT VALID`).
- `vercel.json` — SPA rewrites + HTTP Security Headers (có HSTS, `upgrade-insecure-requests`) + cache `/assets/*`.
- `public/_headers` — Header tương đương cho Netlify / Cloudflare Pages (được copy vào cả `dist/`, `dist-student/`, `dist-admin/`).
- `vitest.config.ts` — Cấu hình Vitest (`environment: 'node'`, `tests/**/*.test.ts`).
- `tests/` (8 file kiểm thử tự động):
  - `tests/dormValidation.test.ts` (27 tests)
  - `tests/supabaseClient.test.ts` (14 tests)
  - `tests/format.test.ts` (12 tests)
  - `tests/adminReports.test.ts` (11 tests)
  - `tests/dormRepository.test.ts` (10 tests)
  - `tests/securityStatic.test.ts` (7 tests)
  - `tests/exportCsv.test.ts` (5 tests)
  - `tests/nativeAndroid.test.ts` (4 tests)
- `SYSTEM_AUDIT_REPORT.md` — Báo cáo kiểm toán tổng hợp này.

---

## 5. Kết quả kiểm thử trước và sau khi sửa

### 5.1. So sánh trước và sau

| Hạng mục kiểm tra | Trước khi sửa | Sau khi sửa (Xác minh độc lập) |
| --- | --- | --- |
| **Vitest (`npm test`)** | *Chưa có bộ test.* Lần quét baseline ban đầu (7 file test của `test-engineer`): `3 failed \| 4 passed (7)` file, `4 failed \| 52 passed (56)` test (phát hiện CSV Formula Injection, `.innerHTML =` trong `Student3DCampusModel.tsx`, và 6 file chứa Tailwind v3 `/12`, `/18`, `/22` + 1 typo fixture). | **PASS** — `Test Files: 8 passed (8)`, `Tests: 90 passed (90)`, `0 failed`, `0 skipped`, `Duration: 1.45s` (Node `v24.14.1`, **Vitest `5.1.2`**, `TEST_EXIT=0`; trước nâng cấp Vitest `3.2.7` cũng đạt `90/90`). |
| **TypeScript (`npx tsc --noEmit`)** | Không có test runner | **PASS** — `TSC_EXIT=0` (0 lỗi kiểu). |
| **Build cả 3 bản (`build`, `build:student`, `build:admin`)** | Vite `5.4.11`, chưa có header/hardening mới | **PASS (Vite `6.4.6`)** — `dist/` (`2621` modules, `10.63s`, `BUILD_EXIT=0`), `dist-student/` (`2616` modules, `8.55s`, `BUILD_STUDENT_EXIT=0`), `dist-admin/` (`2536` modules, `7.81s`, `BUILD_ADMIN_EXIT=0`). |
| **Sourcemaps & `_headers` trong bundle** | Chưa tắt `sourcemap: false`, chưa có `_headers` | **PASS** — Cả 3 thư mục Vite `6.4.6` đều có `maps=0`, `_headers=True`, `bad_hits=0`. |
| **Rebuild Android APK (`scripts/build-android-apk.ps1 -Portal both`)** | APK cũ `v2.3` (`versionCode 5`, `allowBackup="true"`, build trước các bản vá) | **PASS (`APK_BUILD_EXIT=0`, `v2.3.1`, `versionCode 6`)** — `KTX-SmartHub-Student.apk` (`8,998,033` bytes, `30/12/2026 22:07:48`), `KTX-SmartHub-Admin.apk` (`8,699,347` bytes, `30/12/2026 22:09:01`, build thành công trong `30s`). Chỉ tải `KTX-SmartHub-Student.apk` lên GitHub Release `v2.3` (không bao giờ tải APK Admin). |
| **Supabase Advisors (live `ggpgslyjadrpofyhtrfk`)** | Security: `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable`, `auth_leaked_password_protection`. Performance: 2 `unindexed_foreign_keys`, 1 `auth_rls_initplan`, 17 `unused_index`. | Đã giải quyết `anon_security_definer_function_executable`, `auth_rls_initplan`, và cả 2 `unindexed_foreign_keys`. Còn lại `authenticated_security_definer_function_executable` (bình thường cho RLS), `auth_leaked_password_protection` (cần bật Dashboard) và 28 `unused_index` INFO (dataset nhỏ). |
| **Toàn vẹn dữ liệu Supabase (chỉ đọc)** | — | `buildings=3, rooms=24, students=22, admin_users=1, contracts=21, invoices=24, utility_readings=14`; `over_capacity_rooms=0`, `bad_utility_rows=0`, `negative_invoice_rows=0`, `duplicate_room_month_invoices=0`, `orphan_contracts=0`, `duplicate_student_cccd=0`. |
| **Quét bảo mật `npm audit`** | `4` lỗ hổng trước khi thêm `vitest`; `7` lỗ hổng devDeps với `vitest@3.2.7` (`3 critical, 1 high, 2 moderate, 1 low`). | **`npm audit --omit=dev`: `found 0 vulnerabilities` (`exit 0`).**<br>**Full `npm audit`: `found 0 vulnerabilities` (`exit 0`).** |

### 5.2. Quét rò rỉ bí mật trong Bundle (`dist/`, `dist-student/`, `dist-admin/`)

| Mẫu tìm kiếm | Kết quả trên cả 3 bản | Giải thích xác minh |
| --- | --- | --- |
| `ktx2026` | **0 hits** | Đã loại bỏ hoàn toàn khỏi mã nguồn & bundle. |
| `DEMO_ADMIN_USER` | **0 hits** | Đã loại bỏ hoàn toàn. |
| `switchRole('admin')` | **0 hits** | Đã loại bỏ hoàn toàn. |
| `BEGIN ... PRIVATE KEY` | **0 hits** | Không có private key trong bundle. |
| JWT literal (`eyJhbGciOi...`) | `1` hit / bản (`index-*.js`) | Đã giải mã an toàn chỉ xem claim (không in token): **`iss: supabase`, `role: anon`, `has_ref: true`** — đúng là public anon key từ `VITE_SUPABASE_ANON_KEY`. |
| `service_role` | `6` line-hits (`8` ngữ cảnh) / bản | 100% là hàm chặn `isLikelyServiceRoleKey` (`=== "service_role"`), thông báo lỗi từ chối khóa đặc quyền, và chuỗi SQL `GRANT ... TO service_role;` nhúng từ `supabase/schema.sql`. |
| `sb_secret_` / `sbp_` | `3` / `2` line-hits / bản | 100% là bộ lọc từ chối khóa bí mật trong `supabaseClient.ts` và nội bộ SDK `@supabase/supabase-js`. |

### 5.3. Kiểm tra HTTP Security Headers trên preview server (`http://127.0.0.1:4187/`)

Không chạm tới cổng `4173` của người dùng. Đã khởi chạy preview riêng trên `127.0.0.1:4187`, kiểm tra bằng `Invoke-WebRequest`, sau đó tắt sạch tiến trình (kiểm tra lại cổng `4187`, `9233`, `9234` đều không còn listener).

- `HTTP_STATUS=200`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `Cross-Origin-Opener-Policy: same-origin`
- `X-XSS-Protection: 0`
- `Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co https://fonts.googleapis.com https://fonts.gstatic.com`
- *(Ghi chú: VietQR được sinh cục bộ qua EMVCo `buildVietQrPayload`, không gọi `img.vietqr.io`, nên `img-src 'self' data: blob:` không làm hỏng QR.)*

### 5.4. Kiểm thử E2E & Responsive trên Headless Chrome CDP (`127.0.0.1:4187`)

Chạy thực tế bằng Node `v24.14.1` điều khiển Chrome headless (SwiftShader WebGL), đã ghi nhận trung thực từng kết quả:

- **Console / Page Errors:** **`0`** (không có lỗi JS, không có lỗi CSP).
- **Console Warnings:** `5` cảnh báo không nghiêm trọng từ Three.js (`Multiple instances of Three.js being imported`, `THREE.Clock` deprecated, `PCFSoftShadowMap` removed/fallback).
- **HTTP >= 400:** Duy nhất **`1`** — đúng theo kỳ vọng kiểm thử từ chối đăng nhập sai mật khẩu Admin: `HTTP 400` tại `https://ggpgslyjadrpofyhtrfk.supabase.co/auth/v1/token`.
- **Các luồng đã xác minh PASS thực tế:**
  - Landing page (`1440×900`): `scrollWidth/innerWidth = 1434/1440`, không có `"cư dân"`.
  - Màn hình Đăng nhập hợp nhất (`1440×900`, `768×1024`, `390×844`): không có tab chuyển vai trò, không có `/admin` hay `/student`, 1 nút submit, không tràn ngang.
  - Chuyển chế độ **Quên mật khẩu** & **Tạo tài khoản** (`input` họ tên, mã SV, xác nhận mật khẩu, nút quay lại) đều hoạt động.
  - Nhập sai mật khẩu cho `vunopro2007001@gmail.com`: Supabase Auth trả `HTTP 400` (cùng preflight/call `200` trước đó), hiện thông báo `"Email/mã sinh viên hoặc mật khẩu không chính xác."`, giữ nguyên tại màn hình Login.
  - Đăng nhập demo Sinh viên (`TT601001` / `sv2026@demo`) trên `1440×900` và `1280×800`: không có `"cư dân"`, không lộ `"Supabase"`, giữ `"Lần quét gần nhất"`, không có widget streak, mã `TT601001` scramble qua `textContent` sạch, **`DormKeycard` `Ngày sinh` hiển thị trọn `"14/03/2005"` ở `1280×800`**.
  - Dropdown tài khoản Sinh viên ở Header: không có `"Mở Cổng Admin"` hay `/admin`.
  - Chuyển đổi giao diện Sáng / Tối: `dark: false -> true` hoạt động.
  - Các tab Sinh viên (`Hóa đơn & thanh toán` — phép cộng `1.100.000 + 437.500 + 165.000 + 120.000 = 1.822.500 đ`, chia 3 ≈ `607.500 đ/người` khớp chính xác; `Phòng ở của tôi`; `Báo hỏng & hỗ trợ`): đều không tràn ngang (`1434/1440`), không có `"cư dân"` / `"Supabase"`.
  - Tablet (`768×1024`, `762/768`) và Mobile `StudentMobileAppView` (`390×844`, `390/390`): không tràn ngang, điều hướng bottom nav sạch.
- **Lưu ý trung thực về phạm vi chưa test live trên trình duyệt:**
  - Chưa đăng nhập bằng mật khẩu Admin thật (không lưu/đoán mật khẩu) nên các trang sau đăng nhập Admin (`Dashboard`, `RoomsPage`, `StudentsPage`, `BillingPage`, `OperationsPage`, `ReportsPage` in A4 `window.print()`, `AdminMobileCockpit`, `DatabaseModal`) được xác minh bằng code review + TypeScript + Vitest + build, chưa click trực tiếp trong trình duyệt.
  - Tab phụ `Mô hình 3D` bên trong `Phòng ở của tôi` chưa được click trúng trong script tự động (ảnh chụp vẫn ở `Mặt bằng 2D`), dù Dashboard đã nạp `4` canvas (gồm widget 3D) không phát sinh lỗi console.
- **Ảnh chụp màn hình xác minh (lưu trong artifact directory):**
  - [verify-landing-desktop.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-landing-desktop.png)
  - [verify-login-desktop.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-login-desktop.png)
  - [verify-login-mobile.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-login-mobile.png)
  - [verify-student-desktop-1280.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-student-desktop-1280.png) *(xác nhận `14/03/2005` không bị cắt)*
  - [verify-student-theme-toggled.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-student-theme-toggled.png)
  - [verify-student-billing.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-student-billing.png)
  - [verify-student-rooms.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-student-rooms.png)
  - [verify-student-ops.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-student-ops.png)
  - [verify-student-mobile-clean.png](file:///C:/Users/Minh%20V%C5%A9/.gemini/antigravity/brain/52d76c18-b589-42e7-9ca4-6441bf48ba67/verify-student-mobile-clean.png)

*(Ghi chú: dòng log expected `[dormRepository] Failed to read optional table "market_posts".` xuất hiện trong stderr của `npm test` là hành vi chủ đích của unit test mô phỏng lỗi bảng tùy chọn.)*

---

## 6. Những vấn đề còn tồn tại và đề xuất cải thiện

1. **Khóa PII Sinh viên sau Supabase Auth (Ưu tiên #1 — Critical/High):**
   - Hiện `public_read_*` và `student_demo_insert/update_*` mở quyền cho `anon` để phục vụ chế độ demo.
   - Đề xuất: thêm `auth_user_id UUID UNIQUE REFERENCES auth.users(id)` vào `public.students`, bỏ mật khẩu demo tĩnh `sv2026@demo`, chuyển policy sang `auth.uid() = auth_user_id OR public.is_admin()`, và khóa cập nhật cột duyệt (`status`, `assignee`, `resolution_note`, `review_note`) chỉ cho Admin/Edge Function.
2. **Rate Limiting phía server & Bảo vệ mật khẩu:**
   - Hiện chỉ dựa vào giới hạn mặc định của Supabase GoTrue.
   - Đề xuất: đặt Cloudflare/WAF hoặc Edge Function rate-limit cho đăng nhập, đăng ký, gửi đơn KTX công khai; bật **Leaked Password Protection** (`auth_leaked_password_protection`) và chính sách mật khẩu `>= 10` ký tự trong Supabase Dashboard; cân nhắc chuyển implicit flow sang **PKCE**.
3. **Đối soát thanh toán VietQR thực tế (Webhook):**
   - Hiện nút thanh toán cập nhật trạng thái phía client (`markInvoicePaid`).
   - Đề xuất: tích hợp webhook ngân hàng/cổng thanh toán (SePay / Casso / PayOS...) xác thực chữ ký HMAC ở server/Edge Function để cập nhật `invoices.status = 'paid'` trong giao dịch DB nguyên tử.
4. **Siết chặt CSP & CORS:**
   - Cân nhắc bỏ `'unsafe-inline'` khỏi `style-src` nếu môi trường cho phép (dùng nonce/hash hoặc CSS tĩnh); nếu tự host Supabase bằng domain riêng, cần bổ sung domain đó vào `connect-src`. Thiết lập CORS allowlist rõ ràng cho mọi Edge Function/API mới (lưu ý `Access-Control-Allow-Origin: *` ở kết quả preview chỉ là mặc định của `vite preview`).
5. **Hoàn thiện cấu hình Android / Capacitor cho Release Production:**
   - Hai cờ `android:allowBackup="false"` và `android:usesCleartextTraffic="false"` đã được bật, `versionCode 6` / `versionName "2.3.1"` đã cập nhật và 2 APK (`Student`, `Admin`) đã rebuild thành công.
   - Đề xuất tiếp theo trước khi phát hành chính thức: thu hẹp `config.xml` và `file_paths.xml`, chuyển từ debug keystore sang **release keystore bảo mật**, và dọn file APK cũ `KTX-SmartHub-TT601-K16.apk` (`26/12/2026`).
6. **Kế hoạch Backup / PITR & Xác thực ràng buộc DB (`VALIDATE CONSTRAINT`):**
   - Thiết lập lịch sao lưu tự động và Point-in-Time Recovery (PITR) trên Supabase trước khi vận hành thật.
   - Do kiểm tra live DB hiện có `0` orphan / `0` dòng lỗi, có thể lần lượt chạy `VALIDATE CONSTRAINT` cho các `chk_*` và `fk_*` trong `supabase/migrations/20261230_security_hardening_indexes_checks.sql`. Cân nhắc thêm `UNIQUE(room_id, month)` cho `invoices` và `utility_readings` sau khi thống nhất nghiệp vụ.
7. **Vệ sinh lịch sử Git:**
   - Xoay vòng/thu hồi vĩnh viễn mọi thông tin xác thực cũ và cân nhắc làm sạch lịch sử commit `fdf91dd`, `f23594b` (cần phối hợp cả nhóm vì `git filter-repo` thay đổi hash). *(Lưu ý: `npm audit` đã đạt **`0` lỗ hổng** cả runtime lẫn `devDependencies` sau đợt nâng cấp `vite 6.4.6` / `vitest 5.1.2` / `postcss 8.5.35` / `esbuild 0.25.12` / `tar 8.2.3`.)*
8. **Các cải tiến nhỏ về UI / Code Hygiene:**
   - Xóa khối comment bị lặp tại `supabase/schema.sql:463-483`.
   - Khắc phục cảnh báo trùng instance Three.js và API deprecated (`THREE.Clock`, `PCFSoftShadowMap`).
   - Lazy-load `supabase/schema.sql` trong `DatabaseModal` để `dist-student` không nhúng DDL.
   - Xử lý `useLandingDormData.ts:201` (`cccd` mẫu cố định `'001207019999'`), `AboutPage.tsx:393` (nhánh chết), ngày tham chiếu cố định trong `StudentBillingInsights`/`ReportsPage`, dropdown chọn sinh viên trong `OperationsPage.tsx:439`, nhãn `Hệ Đào tạo` trên `DormKeycard` và tiêu đề header mobile `390px` (`"Tr..."`), quyết định chính sách ẩn/hiện SĐT bạn cùng phòng & người đăng chợ, và kiểm tra thủ công lại tab `Mô hình 3D` + toàn bộ luồng Admin sau đăng nhập thật (đặc biệt bản in A4 `ReportsPage`).

---

## 7. Đánh giá mức độ sẵn sàng triển khai Production

### Phán quyết: **Đạt chuẩn Demo / Đồ án / Staging nội bộ — CHƯA sẵn sàng triển khai Production thực tế**

- **Cho mục đích Demo / Bảo vệ đồ án / Đánh giá nội bộ:** **SẴN SÀNG (`READY FOR DEMO`).** Toàn bộ 90/90 bài kiểm thử tự động, kiểm tra TypeScript, 3 bản build độc lập, bundle secrets check, security headers, sửa lỗi UI trọng yếu (`DormKeycard`, `AdminMobileCockpit`, `ReportsPage` print, `Pagination`) và kiểm tra live DB integrity đều đạt.
- **Cho mục đích Production thực tế (dữ liệu sinh viên thật & thu tiền thật):** **CHƯA SẴN SÀNG (`NOT READY FOR LIVE PRODUCTION`).**

### Checklist bắt buộc trước khi Go-Live Production

- [ ] Gắn `students.auth_user_id` với Supabase Auth, tắt hoàn toàn mật khẩu tĩnh `sv2026@demo`.
- [ ] Thay policy `public_read_*` và `student_demo_insert/update_*` bằng RLS theo `auth.uid()` và `public.is_admin()`.
- [ ] Bật `auth_leaked_password_protection`, chính sách mật khẩu mạnh (`>= 10` ký tự) và rate limiting (WAF/Edge Function).
- [ ] Tích hợp webhook ngân hàng xác thực HMAC cho thanh toán VietQR (bỏ tự xác nhận phía client).
- [ ] Chạy `VALIDATE CONSTRAINT` cho toàn bộ ràng buộc `NOT VALID` và thiết lập backup/PITR định kỳ.
- [x] Nâng cấp `devDependencies` (`vite 6.4.6`, `@vitejs/plugin-react 4.7.0`, `vitest 5.1.2`, `postcss 8.5.35`, `esbuild 0.25.12`, `tar 8.2.3`) → `npm audit` = `0`, `90/90` test & 3 bản build PASS.
- [x] Khắc phục `AndroidManifest.xml` (`allowBackup="false"`, `usesCleartextTraffic="false"`), nâng `versionCode 6` / `versionName "2.3.1"` và rebuild cả `KTX-SmartHub-Student.apk` lẫn `KTX-SmartHub-Admin.apk`.
- [ ] Ký APK bằng **release keystore** (thay cho debug keystore), thu hẹp `config.xml` / `file_paths.xml` và dọn APK cũ `KTX-SmartHub-TT601-K16.apk`.
- [ ] Hoàn tất kiểm thử E2E thủ công với tài khoản Admin thật (bao gồm bản in A4 `ReportsPage`, `AdminMobileCockpit`, `DatabaseModal`) và kiểm tra trực quan tab `Mô hình 3D` trên trình duyệt thực tế.
- [ ] Phối hợp xử lý lịch sử Git cũ (`fdf91dd`, `f23594b`) và loại bỏ khối comment trùng trong `supabase/schema.sql`.
