import React, { useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  GraduationCap,
  Menu,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { CtechLogo } from '../../components/ui/CtechLogo';
import { DormKeycard } from '../../components/ui/DormKeycard';
import { RoomKeyTag } from '../../components/ui/RoomKeyTag';
import { PROJECT_INFO } from '../../data/teamInfo';
import type { RoomType } from '../../types';
import { cn, formatCurrency } from '../../utils/format';
import {
  LANDING_FACULTIES,
  type LandingTemplateProps,
  roomStatusLabel,
  roomStatusToTone,
  useLandingDormData,
} from './useLandingDormData';

const OLD_WAY_POINTS = [
  'Ghi sổ giấy, file Excel rời rạc dễ sai sót công nợ',
  'Sinh viên phải xếp hàng dài đóng tiền phòng & điện nước',
  'Khó kiểm tra phòng nào còn giường trống theo từng khu',
  'Mất nhiều ngày tổng hợp báo cáo tạm trú & tài sản',
];

const SMARTHUB_WAY_POINTS = [
  'Một bảng điều khiển trực quan theo Tòa N02 & từng tầng',
  'Theo dõi điện nước và tra cứu hóa đơn VietQR',
  'Mô hình 3D Tòa N02 & Thẻ Sinh viên CTECH 2 mặt điện tử',
  'Xuất trọn bộ 5 nhóm báo cáo A4/CSV chỉ với 1 chạm',
];

const MARQUEE_TAGS = [
  'TÒA N02 CTECH',
  'MÔ HÌNH 3D TƯƠNG TÁC',
  'THANH TOÁN VIETQR 24/7',
  'THẺ SINH VIÊN 2 MẶT',
  'BÁO CÁO 5 NHÓM BAN GIÁM HIỆU',
  'ĐỀ TÀI SỐ 3 · NHÓM 3 · TT601-K16',
];

/**
 * Official CTECH KTX SmartHub Landing Page — Neo-Brutalist CTECH Emerald Edition
 * Adapted directly from SuperDesign's "Lumina SaaS Landing Page" and re-themed
 * to the official CTECH school emerald-green palette (#72E8AE / #00703C / #042415 / #F5B818).
 */
export const LandingLumina: React.FC<LandingTemplateProps> = ({ onOpenLogin }) => {
  const {
    buildings,
    rooms,
    sampleRooms,
    stats,
    roomTiers,
    leader,
    otherMembers,
    getRoomOccupants,
    getRoomEffectiveStatus,
    regForm,
    setRegForm,
    regSubmitted,
    setRegSubmitted,
    regError,
    handleRegSubmit, dbSource, dbError, building, choices, roomType, sending,
    selectTierAndScroll,
  } = useLandingDormData();

  const [mobileMenu, setMobileMenu] = useState(false);

  const scrollTo = (id: string) => {
    setMobileMenu(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-[#042415] antialiased selection:bg-[#042415] selection:text-[#72E8AE]">
      {/* Fixed Bold CTECH Emerald Navbar */}
      <nav className="sticky top-0 z-40 border-b-2 border-[#042415] bg-[#72E8AE]">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="group flex shrink-0 items-center gap-2.5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#042415] bg-white p-0.5 transition-transform group-hover:rotate-6">
              <CtechLogo size="sm" className="h-8 w-8 rounded-md" />
            </div>
            <div className="leading-tight text-left">
              <span className="font-sd-display block whitespace-nowrap text-lg font-black tracking-tight text-[#042415] sm:text-xl">
                KTX SMARTHUB
              </span>
              <span className="block whitespace-nowrap font-mono text-[10px] font-bold uppercase tracking-wider text-[#00592F]">
                CTECH · TÒA N02
              </span>
            </div>
          </button>

          <div className="hidden items-center space-x-8 text-sm font-bold text-[#042415] lg:flex">
            <button
              type="button"
              onClick={() => scrollTo('compare')}
              className="decoration-2 underline-offset-4 hover:underline"
            >
              Khác biệt
            </button>
            <button
              type="button"
              onClick={() => scrollTo('pricing')}
              className="decoration-2 underline-offset-4 hover:underline"
            >
              Bảng giá phòng
            </button>
            <button
              type="button"
              onClick={() => scrollTo('idcard')}
              className="decoration-2 underline-offset-4 hover:underline"
            >
              Thẻ Sinh viên
            </button>
            <button
              type="button"
              onClick={() => scrollTo('register')}
              className="decoration-2 underline-offset-4 hover:underline"
            >
              Đăng ký nội trú
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenLogin('admin')}
              className="hidden whitespace-nowrap text-sm font-bold text-[#042415] hover:underline sm:inline-block"
            >
              Ban Quản lý
            </button>
            <button
              type="button"
              onClick={() => onOpenLogin('student')}
              className="sd-lumina-hard whitespace-nowrap rounded-lg border-2 border-[#042415] bg-[#042415] px-3.5 py-2 text-xs font-extrabold text-white transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-[#00703C] hover:shadow-none sm:px-5 sm:py-2.5 sm:text-sm"
            >
              Vào Cổng SV
            </button>
            <button
              type="button"
              onClick={() => setMobileMenu((p) => !p)}
              aria-label="Mở menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#042415] bg-white text-[#042415] lg:hidden"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t-2 border-[#042415] bg-white px-4 py-4 lg:hidden">
            <div className="flex flex-col space-y-2 text-sm font-bold text-[#042415]">
              <button type="button" onClick={() => scrollTo('compare')} className="py-1.5 text-left">
                So sánh Cách cũ vs SmartHub
              </button>
              <button type="button" onClick={() => scrollTo('pricing')} className="py-1.5 text-left">
                Bảng giá phòng Tòa N02
              </button>
              <button type="button" onClick={() => scrollTo('idcard')} className="py-1.5 text-left">
                Thẻ Sinh viên CTECH 2 mặt
              </button>
              <button type="button" onClick={() => scrollTo('register')} className="py-1.5 text-left">
                Đăng ký nội trú trực tuyến
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenu(false);
                  onOpenLogin('admin');
                }}
                className="sd-lumina-hard mt-2 rounded-lg border-2 border-[#042415] bg-[#72E8AE] py-2 text-center text-[#042415]"
              >
                Mở Cổng Ban Quản lý
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* ================= HERO SECTION (CTECH Green Dotted Neo-Brutalist Split) ================= */}
      <section className="sd-lumina-dots border-b-2 border-[#042415] bg-[#72E8AE] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <div className="sd-lumina-hard inline-flex items-center gap-2 rounded-full border-2 border-[#042415] bg-white px-4 py-1.5 text-xs font-extrabold text-[#042415]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#00703C]" />
              <span>CTECH · KHU KTX TÒA N02 · {PROJECT_INFO.academicYear}</span>
            </div>

            <h1 className="font-sd-display mt-6 text-5xl font-black uppercase leading-[0.98] tracking-tight text-[#042415] sm:text-6xl xl:text-[68px]">
              SỐ HÓA <br />
              <span
                className="inline-block text-white"
                style={{ WebkitTextStroke: '2.5px #042415' }}
              >
                KÝ TÚC XÁ
              </span>{' '}
              <br />
              CHUẨN CTECH.
            </h1>

            <p className="mt-5 max-w-xl text-base font-medium leading-relaxed text-[#042415]/85">
              Không còn sổ giấy rườm rà hay xếp hàng nộp tiền phòng. KTX SmartHub dành cho{' '}
              <strong className="font-extrabold text-[#042415]">{PROJECT_INFO.schoolName}</strong>{' '}
              gom sơ đồ phòng 3D, hợp đồng, hóa đơn VietQR và Thẻ Sinh viên điện tử vào một nơi duy
              nhất.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onOpenLogin('student')}
                className="sd-lumina-hard inline-flex h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-[#042415] bg-[#042415] px-7 py-3.5 text-sm font-extrabold text-white transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-[#00703C] hover:shadow-none"
              >
                <GraduationCap className="h-4 w-4 text-[#72E8AE]" />
                <span>Vào Cổng Sinh viên</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTo('register')}
                className="sd-lumina-hard inline-flex h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-[#042415] bg-white px-7 py-3.5 text-sm font-extrabold text-[#042415] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-[#ECFDF5] hover:shadow-none"
              >
                <Zap className="h-4 w-4 text-[#00703C]" />
                <span>Đăng ký nội trú ngay</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-bold text-[#042415]/80">
              <span>✓ Còn {stats.availableBeds} giường trống</span>
              <span>✓ Thanh toán bằng VietQR</span>
              <span>✓ Tách cổng Admin & Sinh viên</span>
            </div>
          </div>

          {/* Right Neo-Brutalist Live Window Mockup + Floating Pop Toast */}
          <div className="relative lg:col-span-6">
            <div className="sd-lumina-hard-lg overflow-hidden rounded-2xl border-2 border-[#042415] bg-white">
              {/* Deep CTECH Forest macOS Bar */}
              <div className="flex items-center justify-between border-b-2 border-[#042415] bg-[#042415] px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-rose-400" />
                  <span className="h-3 w-3 rounded-full bg-[#F5B818]" />
                  <span className="h-3 w-3 rounded-full bg-[#72E8AE]" />
                </div>
                <span className="font-mono text-[11px] font-bold text-[#72E8AE]">
                  {dbSource === 'none' ? 'CTECH · DỮ LIỆU MẪU' : 'CTECH · TOÀN KHU'}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#042415]/55">
                      GIƯỜNG ĐANG SẴN SÀNG TIẾP NHẬN
                    </span>
                    <p className="font-sd-display mt-1 text-4xl font-black tracking-tight text-[#042415]">
                      {stats.availableBeds} GIƯỜNG
                    </p>
                  </div>
                  <span className="rounded-full border-2 border-[#042415] bg-[#72E8AE] px-3 py-1 font-mono text-xs font-black text-[#042415]">
                    {stats.occupancyRate}% LẤP ĐẦY
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border-2 border-[#042415] bg-[#ECFDF5] p-3.5">
                    <span className="text-xs font-bold text-[#00592F]">Tổng số phòng</span>
                    <p className="mt-1 font-mono text-2xl font-black text-[#042415]">
                      {rooms.length}
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-[#042415] bg-[#00703C] p-3.5 text-white">
                    <span className="text-xs font-bold text-[#A7F3D0]">Sinh viên nội trú</span>
                    <p className="mt-1 font-mono text-2xl font-black">{stats.activeStudents}</p>
                  </div>
                </div>

                {/* Live Room Rows inside Neo-Brutalist Box */}
                <div className="mt-4 space-y-2 rounded-xl border-2 border-[#042415] bg-[#ECFDF5] p-3">
                  {sampleRooms.slice(0, 3).map((r) => {
                    const occ = r.occupiedCount ?? getRoomOccupants(r.id).length;
                    const st = getRoomEffectiveStatus(r);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-lg border border-[#042415]/15 bg-white px-3 py-2 text-xs font-bold text-[#042415]"
                      >
                        <div className="flex items-center gap-2">
                          <RoomKeyTag code={r.code} tone={roomStatusToTone(st)} />
                          <span>
                            {r.type}G · {roomStatusLabel(st)}
                          </span>
                        </div>
                        <span className="font-mono">
                          {occ}/{r.capacity} · {formatCurrency(r.pricePerMonth)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Floating Bottom-Right Neo-Brutalist Toast Badge */}
            <div className="sd-lumina-hard mt-4 inline-flex items-center gap-3 rounded-xl border-2 border-[#042415] bg-white px-4 py-2.5 sm:absolute sm:-bottom-5 sm:-right-3 sm:mt-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#042415] bg-[#00703C] font-black text-white">
                MV
              </div>
              <div className="text-xs">
                <p className="font-medium text-[#042415]/65">Minh họa thẻ sinh viên</p>
                <p className="font-black text-[#042415]">{leader.name} · TT601-K16</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= INFINITE DEEP CTECH GREEN MARQUEE STRIP ================= */}
      <div className="overflow-hidden border-b-2 border-[#042415] bg-[#042415] py-4 text-[#72E8AE]">
        <div className="sd-marquee-track flex w-max items-center gap-8 whitespace-nowrap font-sd-display text-sm font-black uppercase tracking-widest">
          {[...MARQUEE_TAGS, ...MARQUEE_TAGS].map((item, i) => (
            <span key={`${item}-${i}`} className="inline-flex items-center gap-8">
              <span>{item}</span>
              <span className="text-[#F5B818]">★</span>
            </span>
          ))}
        </div>
      </div>

      {/* ================= OLD WAY VS KTX SMARTHUB COMPARISON ================= */}
      <section id="compare" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="text-center">
          <h2 className="font-sd-display text-3xl font-black uppercase tracking-tight text-[#042415] sm:text-5xl">
            CHẤM DỨT CẢNH SỔ SÁCH RỜI RẠC.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm font-medium text-[#042415]/65 sm:text-base">
            So sánh trực tiếp giữa cách quản lý ký túc xá thủ công trước đây và trải nghiệm số hóa
            chuẩn CTECH của KTX SmartHub.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Left Dashed Muted Box */}
          <div className="rounded-3xl border-2 border-dashed border-[#042415]/30 bg-[#f4f7f5] p-7 sm:p-9">
            <h3 className="font-sd-display text-lg font-black uppercase text-[#042415]/45">
              CÁCH QUẢN LÝ CŨ
            </h3>
            <ul className="mt-6 space-y-4 text-sm font-semibold text-[#042415]/60">
              {OLD_WAY_POINTS.map((p) => (
                <li key={p} className="flex items-start gap-3">
                  <span className="mt-0.5 font-black text-rose-500">✕</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Bold CTECH Emerald Hard-Shadow Box */}
          <div className="sd-lumina-hard-lg relative rounded-3xl border-2 border-[#042415] bg-[#72E8AE] p-7 sm:p-9">
            <Sparkles className="absolute right-6 top-6 h-6 w-6 text-[#042415]" />
            <h3 className="font-sd-display text-lg font-black uppercase text-[#042415]">
              CÁCH KTX SMARTHUB CTECH
            </h3>
            <ul className="mt-6 space-y-4 text-sm font-extrabold text-[#042415]">
              {SMARTHUB_WAY_POINTS.map((p) => (
                <li key={p} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#042415] text-[#72E8AE]">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ================= 3 HARD-SHADOW ROOM PRICING CARDS ================= */}
      <section id="pricing" className="border-y-2 border-[#042415] bg-[#ECFDF5] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <span className="inline-block rounded-full border-2 border-[#042415] bg-white px-4 py-1 font-mono text-xs font-black uppercase text-[#00703C]">
              KÝ TÚC XÁ CTECH
            </span>
            <h2 className="font-sd-display mt-3 text-3xl font-black uppercase tracking-tight text-[#042415] sm:text-5xl">
              BẢNG GIÁ PHÒNG TOÀN KHU
            </h2>
          </div>

          <div className="mx-auto mt-10 grid max-w-md grid-cols-1 gap-6">
            {roomTiers.map((tier) => (
              <div
                key={tier.type}
                className={cn(
                  'sd-lumina-hard-lg flex flex-col justify-between rounded-3xl border-2 border-[#042415] p-6',
                  tier.featured ? 'bg-[#72E8AE]' : 'bg-white'
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border-2 border-[#042415] bg-[#042415] px-3 py-1 text-[11px] font-extrabold uppercase text-[#72E8AE]">
                      {tier.badge}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-black text-[#00592F]">
                      <BedDouble className="h-4 w-4" /> Còn {tier.freeBeds} giường
                    </span>
                  </div>

                  <h3 className="font-sd-display mt-5 text-xl font-black text-[#042415]">
                    {tier.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#042415]/75">{tier.subtitle}</p>

                  <div className="mt-5 border-y-2 border-[#042415] py-4">
                    <span className="font-mono text-3xl font-black text-[#042415]">
                      {tier.freeBeds ? formatCurrency(tier.minPrice) : 'Hết chỗ'}
                    </span>
                    <span className="ml-1.5 text-xs font-bold text-[#042415]/70">{tier.freeBeds ? "/ tháng" : ""}</span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs font-bold text-[#042415]/90">
                    {tier.perks.map((p) => (
                      <li key={p} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#00703C]"
                          strokeWidth={3}
                        />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={!tier.freeBeds} onClick={() => selectTierAndScroll(tier.type)}
                  className="sd-lumina-hard mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#042415] bg-[#042415] text-sm font-extrabold text-white transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-[#00703C] hover:shadow-none"
                >
                  <span>Chọn phòng {tier.type} giường</span>
                  <ArrowRight className="h-4 w-4 text-[#72E8AE]" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= INTERACTIVE ID CARD + INLINE CTECH GREEN FORM ================= */}
      <section id="idcard" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          <div className="sd-lumina-hard-lg rounded-3xl border-2 border-[#042415] bg-[#ECFDF5] p-6 lg:col-span-5">
            <span className="inline-block rounded-lg border-2 border-[#042415] bg-[#72E8AE] px-3 py-1 text-xs font-black uppercase text-[#042415]">
              THẺ SINH VIÊN CTECH 2 MẶT
            </span>
            <p className="mb-4 mt-2 text-xs font-bold text-[#042415]/70">
              Chạm vào thẻ để xoay lật xem mặt sau & mã QR điểm danh cổng Tòa N02.
            </p>
            <DormKeycard
              studentName="Đinh Minh Vũ"
              studentCode="6160287"
              classNameLabel="TT601-K16"
              dateOfBirth="08/04/2007"
              faculty="Công Nghệ Thông Tin"
              academicTerm="2025-2028"
              trainingSystem="Cao Đẳng Chính Quy"
              roomCode="N02-305"
              buildingName="Tòa N02 - Khu KTX CTECH"
              statusTone="available"
              interactive
            />
          </div>

          <div
            id="register"
            className="sd-lumina-hard-lg rounded-3xl border-2 border-[#042415] bg-[#72E8AE] p-6 sm:p-8 lg:col-span-7"
          >
            <span className="inline-block rounded-lg border-2 border-[#042415] bg-[#042415] px-3 py-1 text-xs font-black uppercase text-[#72E8AE]">
              ĐĂNG KÝ NỘI TRÚ ONLINE
            </span>
            <h3 className="font-sd-display mt-3 text-2xl font-black uppercase text-[#042415] sm:text-3xl">
              Gửi hồ sơ giữ giường ngay!
            </h3>

            {regSubmitted ? (
              <div className="mt-6 space-y-4 rounded-2xl border-2 border-[#042415] bg-white p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#00703C]" />
                <p className="text-base font-black text-[#042415]">
                  {dbSource === 'none' ? 'Đã lưu trên thiết bị, chưa gửi Ban Quản lý. Đơn mẫu của' : 'Đã tiếp nhận đơn của'} {regSubmitted.fullName} ({regSubmitted.studentCode}) — Phòng{' '}
                  {regSubmitted.roomType} giường. Mã đơn {regSubmitted.id}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenLogin('student')}
                    className="rounded-xl bg-[#042415] px-4 py-3 text-white"
                  >
                    Vào cổng sinh viên
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegSubmitted(null)}
                    className="rounded-xl border-2 border-[#042415] bg-white px-4 py-2.5 text-xs font-extrabold text-[#042415]"
                  >
                    Gửi đơn khác
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegSubmit} className="mt-6 space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={regForm.fullName}
                    onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Họ và tên sinh viên *"
                    className="h-11 w-full rounded-xl border-2 border-[#042415] bg-white px-3.5 text-sm font-semibold text-[#042415] placeholder:text-[#042415]/45 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={regForm.studentCode}
                    onChange={(e) => setRegForm((p) => ({ ...p, studentCode: e.target.value }))}
                    placeholder="Mã số HSSV (VD: 6160399) *"
                    className="h-11 w-full rounded-xl border-2 border-[#042415] bg-white px-3.5 font-mono text-sm font-bold text-[#042415] placeholder:text-[#042415]/45 focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    aria-label="Số điện thoại" value={regForm.phone}
                    onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Số điện thoại *"
                    className="h-11 w-full rounded-xl border-2 border-[#042415] bg-white px-3.5 text-sm font-semibold text-[#042415] placeholder:text-[#042415]/45 focus:outline-none"
                  />
                  <input required type="email" placeholder="Email liên hệ *" aria-label="Email liên hệ"
                    value={regForm.email} onChange={e => setRegForm(p => ({ ...p, email: e.target.value }))}
                    className="h-11 rounded-xl border-2 border-[#042415] px-3 text-sm text-[#042415]" />
                  <input required placeholder="Lớp *" aria-label="Lớp" value={regForm.className}
                    onChange={e => setRegForm(p => ({ ...p, className: e.target.value }))}
                    className="h-11 rounded-xl border-2 border-[#042415] px-3 text-sm text-[#042415]" />
                  <select required aria-label="Giới tính" value={regForm.gender}
                    onChange={e => setRegForm(p => ({ ...p, gender: e.target.value as 'Nam' | 'Nữ' }))}
                    className="h-11 rounded-xl border-2 border-[#042415] bg-white px-3 text-sm text-[#042415]">
                    <option value="">Giới tính *</option><option>Nam</option><option>Nữ</option>
                  </select>
                  <select
                    aria-label="Loại phòng"
                    value={roomType ?? ''}
                    onChange={(e) =>
                      setRegForm((p) => ({
                        ...p,
                        preferredRoomType: Number(e.target.value) as RoomType,
                      }))
                    }
                    className="h-11 w-full rounded-xl border-2 border-[#042415] bg-white px-3 text-sm font-bold text-[#042415] focus:outline-none"
                  >
                    {!choices.length && <option value="">Không còn phòng phù hợp</option>}
                    {choices.map(c => <option key={c.type} value={c.type}>Phòng {c.type} giường · từ {formatCurrency(c.price)}</option>)}
                  </select>
                  <select
                    aria-label="Tòa nhà" value={building?.id ?? ""}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, preferredBuildingId: e.target.value }))
                    }
                    className="h-11 w-full rounded-xl border-2 border-[#042415] bg-white px-3 text-sm font-bold text-[#042415] focus:outline-none"
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.gender})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Khoa" value={regForm.faculty}
                    onChange={(e) => setRegForm((p) => ({ ...p, faculty: e.target.value }))}
                    className="h-11 w-full rounded-xl border-2 border-[#042415] bg-white px-3 text-sm font-bold text-[#042415] focus:outline-none"
                  >
                    {LANDING_FACULTIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                {dbError && <p role="alert">Không thể tải phòng. Vui lòng thử lại sau.</p>}
                {regError && <p role="alert" className="font-bold text-rose-700">{regError}</p>}

                <button
                  disabled={sending || !roomType} type="submit"
                  className="sd-lumina-hard inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#042415] bg-[#042415] text-sm font-black uppercase text-[#72E8AE] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-[#00703C] hover:text-white hover:shadow-none"
                >
                  <Send className="h-4 w-4" />
                  <span>{sending ? 'Đang gửi…' : 'Gửi đơn đăng ký ' + (building?.code ?? '')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* ================= DEEP CTECH FOREST FOOTER ================= */}
      <footer className="border-t-2 border-[#042415] bg-[#042415] px-4 py-10 text-center text-xs text-white/75">
        <div className="mx-auto max-w-6xl space-y-2">
          <div className="flex items-center justify-center gap-2">
            <CtechLogo size="sm" className="h-7 w-7 rounded-md bg-white p-0.5" />
            <span className="font-sd-display text-sm font-black uppercase tracking-wider text-[#72E8AE]">
              KTX SMARTHUB · {PROJECT_INFO.schoolShortName}
            </span>
          </div>
          <p className="font-bold text-white/90">
            {PROJECT_INFO.fullTitle} · {PROJECT_INFO.schoolName}
          </p>
          <p className="text-white/70">
            {PROJECT_INFO.groupName} · Trưởng nhóm:{' '}
            <strong className="text-[#72E8AE]">{leader.name}</strong> · Thành viên:{' '}
            {otherMembers.map((m) => m.name).join(', ')}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingLumina;
