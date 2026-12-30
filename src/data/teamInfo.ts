import type { TeamMember } from '../types';

export interface ProjectInfo {
  topicNumber: string;
  topicName: string;
  fullTitle: string;
  schoolShortName: string;
  schoolName: string;
  className: string;
  groupName: string;
  systemName: string;
  tagline: string;
  academicYear: string;
}

export const PROJECT_INFO: ProjectInfo = {
  topicNumber: '3',
  topicName: 'Quản lý ký túc xá',
  fullTitle: 'Đề tài số 3: Quản lý ký túc xá – Lớp TT601-K16',
  schoolShortName: 'CTECH',
  schoolName: 'Trường Cao đẳng Kỹ thuật - Công nghệ Bách khoa',
  className: 'TT601-K16',
  groupName: 'Nhóm 3',
  systemName: 'KTX SmartHub',
  tagline: 'Nền tảng Quản lý Ký túc xá Thông minh chuẩn SaaS Giáo dục',
  academicYear: 'Năm học 2026 – 2027',
};

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'tm-1',
    name: 'Đinh Minh Vũ',
    isLeader: true,
    role: 'Trưởng nhóm · Kiến trúc hệ thống & Thiết kế UI/UX',
    module: 'Kiến trúc lõi, Giao diện SaaS & Điều phối dự án',
    responsibilities: [
      'Thiết kế hệ thống UI/UX chuẩn Edu-SaaS & chế độ Sáng/Tối',
      'Xây dựng kiến trúc State/LocalStorage & phân quyền RBAC',
      'Điều phối tiến độ, tích hợp & kiểm thử toàn hệ thống',
    ],
    initials: 'MV',
    color: 'from-indigo-600 to-blue-600',
  },
  {
    id: 'tm-2',
    name: 'Đỗ Quyết Trọng',
    role: 'Thành viên · Thống kê & Dashboard',
    module: 'Tổng quan KPI & Biểu đồ trực quan',
    responsibilities: [
      'Thiết kế hệ thống chỉ số KPI vận hành thời gian thực',
      'Xây dựng biểu đồ doanh thu, công nợ & tỷ lệ lấp đầy',
      'Phát triển giao diện tổng quan riêng cho Sinh viên',
    ],
    initials: 'QT',
    color: 'from-blue-600 to-cyan-600',
  },
  {
    id: 'tm-3',
    name: 'Nguyễn Văn Triển',
    role: 'Thành viên · Quản lý Phòng ở',
    module: 'Tòa nhà, Sơ đồ phòng & Xếp/Chuyển phòng',
    responsibilities: [
      'Xây dựng sơ đồ lưới phòng trực quan theo Tòa & Tầng',
      'Quản lý loại phòng (4, 6, 8 giường) & trạng thái trống',
      'Xử lý nghiệp vụ xếp phòng mới và chuyển phòng nội trú',
    ],
    initials: 'VT',
    color: 'from-emerald-600 to-teal-600',
  },
  {
    id: 'tm-4',
    name: 'Lê Huy Đạo',
    role: 'Thành viên · Sinh viên & Hợp đồng',
    module: 'Hồ sơ sinh viên, Duyệt đơn & Hợp đồng',
    responsibilities: [
      'Quản lý hồ sơ sinh viên (CRUD, lọc, tìm kiếm, phân trang)',
      'Quy trình duyệt đơn đăng ký nội trú tự động xếp phòng',
      'Quản lý gia hạn và thanh lý hợp đồng lưu trú',
    ],
    initials: 'HĐ',
    color: 'from-violet-600 to-purple-600',
  },
  {
    id: 'tm-5',
    name: 'Nguyễn Hoàng Giang',
    role: 'Thành viên · Tài chính & Hóa đơn',
    module: 'Điện nước, Hóa đơn tự động & VietQR',
    responsibilities: [
      'Ghi nhận chỉ số điện nước hàng tháng theo từng phòng',
      'Tự động tính tiền phòng, điện nước, dịch vụ & công nợ',
      'Tích hợp mã QR thanh toán và mẫu in hóa đơn chuẩn',
    ],
    initials: 'HG',
    color: 'from-amber-500 to-orange-600',
  },
  {
    id: 'tm-6',
    name: 'Nguyễn Văn Hậu',
    role: 'Thành viên · Vận hành & Hỗ trợ',
    module: 'Sự cố CSVC, Vi phạm nội quy & Thông báo',
    responsibilities: [
      'Cổng tiếp nhận và xử lý yêu cầu sửa chữa cơ sở vật chất',
      'Quản lý biên bản vi phạm nội quy & mức độ xử lý',
      'Hệ thống đăng tải, ghim thông báo chung toàn KTX',
    ],
    initials: 'VH',
    color: 'from-rose-500 to-pink-600',
  },
];
