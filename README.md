# KTX SmartHub — Hệ thống Quản lý Ký túc xá CTECH

[Hướng dẫn cấu hình Resend, Google và Turnstile](./docs/CAU_HINH_XAC_THUC.md)

**Đề tài số 3: Quản lý ký túc xá – Lớp TT601-K16 (Nhóm 3)**  
Trường Cao đẳng Kỹ thuật - Công nghệ Bách khoa (**CTECH**)

[![Live Web Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-1d4ed8?logo=githubpages&logoColor=white)](https://mvdzvcl.github.io/KTX-SmartHub-Nhom3-TT601-K16/)
[![Android Release v2.3.1](https://img.shields.io/badge/Android_APK-v2.3.1_(code_6)-059669?logo=android&logoColor=white)](https://github.com/mvdzvcl/KTX-SmartHub-Nhom3-TT601-K16/releases/tag/v2.3)
[![Tests 95/95](https://img.shields.io/badge/Vitest_5.1.2-95%2F95_passed-16a34a?logo=vitest&logoColor=white)](./SYSTEM_AUDIT_REPORT.md)
[![npm audit](https://img.shields.io/badge/npm_audit-0_vulnerabilities-0d9488?logo=npm&logoColor=white)](./SYSTEM_AUDIT_REPORT.md)
[![React 18](https://img.shields.io/badge/React-18-2563eb?logo=react&logoColor=white)](https://react.dev)
[![Vite 6](https://img.shields.io/badge/Vite-6.4.6-646cff?logo=vite&logoColor=white)](https://vitejs.dev)
[![Three.js](https://img.shields.io/badge/Three.js-Blender_5.3_3D-111827?logo=three.js&logoColor=white)](https://threejs.org)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android_Dual_App-1e1b4b?logo=capacitor&logoColor=white)](https://capacitorjs.com)

> **Trải nghiệm trực tiếp Web Demo (GitHub Pages):** **[https://mvdzvcl.github.io/KTX-SmartHub-Nhom3-TT601-K16/](https://mvdzvcl.github.io/KTX-SmartHub-Nhom3-TT601-K16/)**

## Nhóm thực hiện
- **Trưởng nhóm:** **Đinh Minh Vũ** — Kiến trúc hệ thống, Thiết kế UI/UX, Phân quyền RBAC, Tích hợp CSDL & Mô hình 3D Blender
- **Thành viên:**
  - **Đỗ Quyết Trọng** — Thống kê KPI & Biểu đồ Dashboard
  - **Nguyễn Văn Triển** — Quản lý Tòa nhà, Sơ đồ phòng & Xếp/Chuyển phòng
  - **Lê Huy Đạo** — Quản lý Sinh viên, Duyệt đơn nội trú & Hợp đồng
  - **Nguyễn Hoàng Giang** — Điện nước, Hóa đơn tự động, VietQR & In hóa đơn
  - **Nguyễn Văn Hậu** — Sự cố cơ sở vật chất, Vi phạm nội quy & Thông báo chung

## Tính năng nổi bật

### 1. Cổng Sinh viên (Web + App Android riêng `KTX SmartHub`)
- **Giao diện di động tách biệt hoàn toàn bản máy tính**: Ví **Thẻ sinh viên CTECH** (`ctech-logo.png`) trên nền `Tia Sáng`, hiển thị **Lần quét gần nhất**, lưới 2×4 biểu tượng SuperApp, 4 ô trạng thái gọn, bảng trạng thái phòng & ghi chú nhanh.
- **Sa bàn Blender 3D Tòa N02 & Phòng ở cắt lớp 8 giường (`public/models/*.glb`)**:
  - Xây dựng trực tiếp trên **Blender 5.3.1** với bộ vật liệu PBR (Albedo + Normal Map) và nướng bóng hốc **Raytraced 3D Ambient Occlusion (`COLOR_0`)**.
  - **Quảng trường Biểu tượng Logo CTECH 3D** đúc nổi trên đá cẩm thạch satin, viền đồng vàng 24K & vòng LED xanh ngọc 360°.
  - 3 chế độ ánh sáng (**Ban ngày · Hoàng hôn · Đêm Neon HDR Bloom**), chọn tầng `T1–T4`, xem chi tiết từng phòng & bước vào **Phòng 3D** (2 quạt trần quay 60fps, chọn giường `G1–G8`).
- **Tiện ích & thanh toán**: Quét cổng NFC/QR, hóa đơn & mã **VietQR**, báo hỏng, xin phép về muộn/khách thăm, tiện ích & trợ lý KTX 24/7.

### 2. Cổng Ban Quản lý (Web + App Android riêng `KTX Admin`)
- **Dashboard & Báo cáo 5 nhóm (11 biểu mẫu)**: Tài chính & công nợ, khai báo tạm trú/tạm vắng, biến động nội trú, kiểm kê tài sản & chi phí bảo trì, vi phạm an ninh trật tự, công suất & phân bổ sinh viên (hỗ trợ xem trước & in A4 sạch).
- **Quản lý toàn diện**: Tòa nhà & sơ đồ phòng, sinh viên & hợp đồng, ghi điện nước & hóa đơn tự động, sự cố & thông báo chung.
- **Admin Mobile Cockpit**: Giao diện điều hành di động riêng biệt với vòng tròn lấp đầy, 4 nút lệnh nhanh, thẻ chỉ số vuốt ngang & danh sách duyệt đơn/sự cố theo tab.

### 3. Màn hình đăng nhập hợp nhất (Unified Login)
- Một biểu mẫu đăng nhập duy nhất theo giao diện Cổng Sinh viên — tự động phân tuyến phía máy chủ giữa **Ban Quản lý (Supabase Auth + `public.admin_users`)** và **Sinh viên** (tài khoản Supabase hoặc chế độ demo `localStorage` chỉ dành cho Sinh viên).
- Hỗ trợ đầy đủ luồng **Tạo tài khoản**, **Quên mật khẩu** và **Đặt lại mật khẩu mới** (`PASSWORD_RECOVERY`) tích hợp trực tiếp với Supabase Auth.

## Kiểm thử, Bảo mật & Chất lượng (Security & QA)
Xem chi tiết đầy đủ tại **[SYSTEM_AUDIT_REPORT.md](./SYSTEM_AUDIT_REPORT.md)**.
- **Kiểm thử tự động**: **Vitest `5.1.2` (`95/95` tests passed, `8/8` test files)** bao phủ RBAC, CRUD sinh viên, công suất phòng/giường, hợp đồng, điện nước/hóa đơn chống trùng & chống thanh toán hai lần, CSV, báo cáo, mock Supabase client/repository và quét bảo mật tĩnh.
- **Dependencies sạch**: **`0 npm audit vulnerabilities`** trên cả production lẫn dev dependencies (`vite 6.4.6`, `@vitejs/plugin-react 4.7.0`, `postcss 8.5.35`, `vitest 5.1.2`, `esbuild 0.25.12`, `tar 8.2.3`).
- **Bảo vệ phía Client & HTTP**: Chống CSV formula injection (`exportCsv.ts`), loại bỏ sink `innerHTML` nguy hiểm, chặn `service_role`/`sb_secret_`/`sbp_` trên trình duyệt, bắt buộc HTTPS (trừ loopback) & `sanitizeRedirectTo`, kèm **CSP / `X-Content-Type-Options` / `X-Frame-Options` / `Referrer-Policy` / `Permissions-Policy` / `COOP` / `HSTS`** (`vite.config.ts`, `vercel.json`, `public/_headers`).
- **Bảo mật Android**: `android:allowBackup="false"`, `android:usesCleartextTraffic="false"` (`AndroidManifest.xml`), `androidScheme: 'https'`, `allowMixedContent: false` (`capacitor.config.ts`), release minify bật sẵn.
- **CSDL Supabase**: Bổ sung migration không phá hủy dữ liệu (`supabase/migrations/20261230_security_hardening_indexes_checks.sql`) với index cho khóa ngoại, `CHECK` constraints, thu hồi `EXECUTE` hàm `public.is_admin()` khỏi `PUBLIC`/`anon`, tối ưu `(select auth.uid())` cho `admin_users_select_self` và ghi rõ lộ trình khóa PII trước khi go-live Production.

## Tải ứng dụng Android (`v2.3.1` · `versionCode 6`)
Vào mục **[Releases → v2.3](https://github.com/mvdzvcl/KTX-SmartHub-Nhom3-TT601-K16/releases/tag/v2.3)** để tải bản cập nhật **`KTX-SmartHub-Student.apk` (`v2.3.1`, `versionCode 6`)** mới nhất:
- **`KTX-SmartHub-Student.apk`** — Ứng dụng Cổng Sinh viên (icon Logo CTECH viền xanh ngọc, đã bật `allowBackup="false"` & `usesCleartextTraffic="false"`).
- *(Bản `KTX-SmartHub-Admin.apk` được giữ riêng tư/nội bộ cho chủ sở hữu tự build, không phát hành công khai.)*

## Công nghệ sử dụng
- **Frontend:** React 18, TypeScript, **Vite 6 (`6.4.6`)**, Tailwind CSS 3.4, Framer Motion, Anime.js v5, PostCSS `8.5.35`
- **Kiểm thử:** **Vitest `5.1.2`** (`95/95` tests passed, `0` failed, `0` npm audit vulnerabilities)
- **3D & Đồ họa:** Three.js (`EffectComposer` + `UnrealBloomPass` + `GLTFLoader`), Blender 5.3.1 (`.blend` lưu trong `blender/`)
- **Biểu đồ & QR:** Recharts, Lucide React, `qrcode.react`
- **Mobile:** Capacitor (Android 2 flavors: `student` / `admin`, **`v2.3.1` / `versionCode 6`**, hỗ trợ `EdgeToEdge` WindowInsets & icon adaptive Logo CTECH)
- **CSDL:** Lưu trữ lai `localStorage` + **Supabase (PostgreSQL Cloud)** (`supabase/schema.sql` — 19 bảng dữ liệu + `admin_users`)

## Hướng dẫn chạy cục bộ
```bash
npm install
npm test             # Chạy bộ 95 bài kiểm thử tự động (Vitest)
npx tsc --noEmit     # Kiểm tra kiểu TypeScript
npm run dev          # Cổng đầy đủ (Landing + Student + Admin)
npm run dev:student  # Chỉ Cổng Sinh viên (port 5174)
npm run dev:admin    # Chỉ Cổng Admin (port 5175)
```

### Build 3 bản production
```bash
npm run build
npm run build:student
npm run build:admin
```

### Build 2 file APK Android
```powershell
npm run android:apk      # Xuất KTX-SmartHub-Student.apk & KTX-SmartHub-Admin.apk
npm run android:student  # Chỉ build bản Sinh viên
npm run android:admin    # Chỉ build bản Admin
```

## Triển khai GitHub Pages (CI/CD)
Workflow [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) tự động chạy `npm ci` → `npm test` → `npx tsc --noEmit` → `npm run build` (`VITE_BASE_PATH=/KTX-SmartHub-Nhom3-TT601-K16/`) → tạo `dist/404.html` fallback SPA và triển khai lên GitHub Pages khi push vào `main` (hoặc chạy thủ công qua `workflow_dispatch`).

### Cấu hình biến môi trường trên GitHub & Supabase
1. Vào **GitHub Repo → Settings → Secrets and variables → Actions → Variables** và thêm:
   - `VITE_SUPABASE_URL` — Project URL công khai của dự án Supabase
   - `VITE_SUPABASE_ANON_KEY` — Anon / Publishable Key công khai (**tuyệt đối không** dùng `service_role` hoặc secret key)
2. Bật **Settings → Pages → Source: GitHub Actions**.
3. Trong **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, thêm URL:
   - `https://mvdzvcl.github.io/KTX-SmartHub-Nhom3-TT601-K16/`
   - `https://mvdzvcl.github.io/KTX-SmartHub-Nhom3-TT601-K16/**`  
   để email xác nhận tài khoản và **Đặt lại mật khẩu mới** quay về đúng trang GitHub Pages.

## Kết nối Cơ sở dữ liệu & Khóa bảo mật Admin (Supabase Auth + RLS)
1. Tạo dự án trên [supabase.com](https://supabase.com) và chạy toàn bộ `supabase/schema.sql` trong **SQL Editor** (tạo 19 bảng dữ liệu, bảng `public.admin_users`, hàm `public.is_admin()` và chính sách RLS). Với CSDL đã tồn tại, sao lưu rồi áp dụng các tệp trong `supabase/migrations` theo thứ tự ngày. Chạy [bản cập nhật phân quyền](supabase/migrations/20261231_private_dorm_access.sql) trước khi đưa bản web này lên mạng. Bản web dùng hàm `dorm_catalogue()` để lấy số chỗ trống và lưu lịch sử chuyển phòng trong `contracts.transfers`.
2. Sao chép `.env.example` thành `.env.local`, điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, sau đó chạy lại `npm run dev`.
3. **Tạo tài khoản Ban Quản lý bí mật (chỉ chủ dự án biết):**
   - Vào **Supabase Dashboard → Authentication → Users → Add user → Create new user** (nhập email & mật khẩu riêng của bạn, bật *Auto Confirm User*).
   - Sao chép **User UID** vừa tạo rồi chạy trong **SQL Editor**:
     ```sql
     INSERT INTO public.admin_users (user_id, email, full_name)
     VALUES ('<USER_UID>', '<email_admin_cua_ban>', 'Ban Quản lý KTX');
     ```
   - Không có mật khẩu Admin cứng nào trong mã nguồn — mọi quyền Thêm/Sửa/Xóa trên các bảng quản trị cốt lõi đều bị RLS chặn ở máy chủ nếu không có phiên đăng nhập hợp lệ trong `public.admin_users`.

4. **Liên kết tài khoản sinh viên.** Đối chiếu hồ sơ đã xác minh với UID trong Authentication → Users. Điền UID tương ứng vào `students.auth_user_id` ở Table Editor. Mỗi UID chỉ liên kết với một hồ sơ. Hồ sơ chưa liên kết sẽ không xuất hiện trong cổng sinh viên. Đơn gửi khi chưa đăng nhập cần được quản lý đối chiếu trước khi gắn `registrations.applicant_id`.
5. **Kiểm tra sau cập nhật.** Thử gửi đơn ở cửa sổ chưa đăng nhập, sau đó tải lại danh sách đơn bằng tài khoản quản lý. Dùng tài khoản sinh viên đã liên kết để kiểm tra hóa đơn phòng. Chỉ quản lý xác nhận thu sau khi đối soát. Bản web chưa kết nối ngân hàng hoặc thiết bị NFC.

Chế độ mẫu chỉ hoạt động khi không cấu hình Supabase. Dữ liệu mẫu được lưu trên thiết bị. Khi dùng Supabase, ứng dụng bỏ bộ nhớ đệm cũ và tắt đăng nhập nhanh. Hãy sao lưu dữ liệu cục bộ cần giữ trước khi chuyển chế độ.
