import { isValidVietnamPhone } from '../../utils/dormValidation';
import { useMemo, useState } from 'react';
import { useDorm } from '../../context/DormContext';
import { TEAM_MEMBERS } from '../../data/teamInfo';
import type { RoomStatus, RoomType, UserRole } from '../../types';
import type { RoomKeyTone } from '../../components/ui/RoomKeyTag';

export interface LandingTemplateProps {
  onOpenLogin: (preferredRole?: UserRole) => void;
}

export const LANDING_FACULTIES = [
  'Công Nghệ Thông Tin',
  'Điện - Điện tử',
  'Cơ khí - Ô tô',
  'Kinh tế - Quản trị',
  'Ngôn ngữ & Du lịch',
];

export const LANDING_CAMPUS_ZONES = [
  { code: 'Tòa N02', label: 'Khu KTX 4 tầng' },
  { code: 'Tòa N01', label: 'Khoa CNTT & Hội trường' },
  { code: 'Tòa N04', label: 'Khu Giảng đường chính' },
  { code: 'Tòa N05', label: 'Thư viện & Căng tin' },
  { code: 'CTECH Plaza', label: 'Quảng trường Hoa Sen' },
];

export function roomStatusToTone(status: RoomStatus): RoomKeyTone {
  switch (status) {
    case 'available':
      return 'available';
    case 'almost_full':
      return 'warning';
    case 'full':
    case 'maintenance':
      return 'danger';
  }
}

export function roomStatusLabel(status: RoomStatus): string {
  switch (status) {
    case 'available':
      return 'Còn chỗ';
    case 'almost_full':
      return 'Sắp đầy';
    case 'full':
      return 'Đã đầy';
    case 'maintenance':
      return 'Bảo trì';
  }
}

export function useLandingDormData() {
  const {
    buildings,
    rooms,
    students,
    announcements,
    getRoomOccupants,
    getRoomEffectiveStatus,
    submitRegistration, dbSource, dbError,
  } = useDorm();

  const [sending, setSending] = useState(false);
  const [regSubmitted, setRegSubmitted] = useState<{
    id: string;
    studentCode: string;
    fullName: string;
    roomType: RoomType;
  } | null>(null);
  const [regError, setRegError] = useState('');
  const [regForm, setRegForm] = useState<{
    fullName: string;
    studentCode: string;
    gender: 'Nam' | 'Nữ' | '';
    email: string;
    className: string;
    faculty: string;
    phone: string;
    hometown: string;
    preferredBuildingId: string;
    preferredRoomType: RoomType;
    note: string;
  }>({
    fullName: '',
    studentCode: '',
    gender: '',
    email: '',
    className: '',
    faculty: LANDING_FACULTIES[0],
    phone: '',
    hometown: '',
    preferredBuildingId: '',
    preferredRoomType: 8,
    note: '',
  });

  const stats = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active').length;
    const totalCapacity = rooms.reduce(
      (sum, r) => (r.status === 'maintenance' ? sum : sum + r.capacity),
      0
    );
    const totalOccupied = rooms.reduce((sum, r) => sum + (r.occupiedCount ?? getRoomOccupants(r.id).length), 0);
    const availableBeds = Math.max(0, totalCapacity - totalOccupied);
    const occupancyRate =
      totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

    return {
      activeStudents: dbSource === "none" ? activeStudents : totalOccupied,
      totalCapacity,
      totalOccupied,
      availableBeds,
      occupancyRate,
    };
  }, [rooms, students, getRoomOccupants, dbSource]);

  const roomTiers = useMemo(() => {
    const defs: {
      type: RoomType;
      badge: string;
      title: string;
      subtitle: string;
      featured?: boolean;
      perks: string[];
    }[] = [
      {
        type: 8,
        badge: 'Tiết kiệm nhất',
        title: 'Phòng Tiêu chuẩn 8 Giường',
        subtitle: 'Năng động, phù hợp tân sinh viên hòa nhập nhanh tại Tòa N02.',
        perks: [
          '4 giường tầng thép sơn tĩnh điện',
          'Bàn học nhóm, giá sách & tủ đồ riêng',
          'Điều hòa, 2 quạt trần & Wifi tốc độ cao',
          'WC khép kín + bình nóng lạnh',
        ],
      },
      {
        type: 6,
        badge: 'Phổ biến nhất',
        title: 'Phòng Nâng cao 6 Giường',
        subtitle: 'Không gian thoáng sáng, cân bằng tối ưu giữa tiện nghi và chi phí.',
        featured: true,
        perks: [
          'Ban công thoáng hướng sân Tòa N02',
          'Tủ khóa cá nhân & ổ cắm từng giường',
          'Điều hòa inverter + đèn LED chuẩn sáng',
          'Ưu tiên gần khu máy giặt & thang bộ',
        ],
      },
      {
        type: 10,
        badge: 'Tiêu chuẩn',
        title: 'Phòng tiêu chuẩn 10 giường',
        subtitle: 'Yên tĩnh tối đa cho sinh viên ôn thi và thực hiện đồ án chuyên ngành.',
        perks: [
          'Sức chứa 10 sinh viên / phòng',
          'Bàn học cá nhân độc lập rộng rãi',
          'Wifi băng thông riêng + điều hòa 2 chiều',
          'Ưu tiên bảo trì CSVC trong ngày',
        ],
      },
    ];

    return defs.map((tier) => {
      const matching = rooms.filter((r) => r.type === tier.type);
      const prices = matching.filter(r => r.status !== 'maintenance' &&
        (r.occupiedCount ?? getRoomOccupants(r.id).length) < r.capacity).map(r => r.pricePerMonth);
      const minPrice = prices.length ? Math.min(...prices) : 0;
      const freeBeds = matching.reduce((acc, r) => {
        if (r.status === 'maintenance') return acc;
        return acc + Math.max(0, r.capacity - (r.occupiedCount ?? getRoomOccupants(r.id).length));
      }, 0);

      return { ...tier, minPrice, freeBeds, roomCount: matching.length };
    });
  }, [rooms, getRoomOccupants]);

  const sampleRooms = useMemo(() => rooms.slice(0, 4), [rooms]);
  const latestAnnouncements = useMemo(() => announcements.slice(0, 3), [announcements]);
  const leader = useMemo(
    () => TEAM_MEMBERS.find((m) => m.isLeader) ?? TEAM_MEMBERS[0],
    []
  );
  const otherMembers = useMemo(
    () => TEAM_MEMBERS.filter((m) => m.id !== leader.id),
    [leader]
  );

  const selectTierAndScroll = (roomType: RoomType, targetId = 'register') => {
    setRegSubmitted(null);
    const match = rooms.find(room => room.type === roomType && room.status !== 'maintenance' &&
      (room.occupiedCount ?? getRoomOccupants(room.id).length) < room.capacity);
    setRegForm(prev => ({ ...prev, preferredRoomType: roomType, preferredBuildingId: match?.buildingId ?? '' }));
    const el = document.getElementById(targetId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const building = buildings.find(b => b.id === regForm.preferredBuildingId) ?? buildings[0];
  const choices = [...roomTiers, { type: 4 as RoomType }].flatMap(tier => {
    const available = rooms.filter(room => room.buildingId === building?.id && room.type === tier.type &&
      room.status !== 'maintenance' && (room.occupiedCount ?? getRoomOccupants(room.id).length) < room.capacity);
    return available.length ? [{ type: tier.type, price: Math.min(...available.map(room => room.pricePerMonth)) }] : [];
  });
  const roomType = choices.find(c => c.type === regForm.preferredRoomType)?.type ?? choices[0]?.type;
  const handleRegSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!regForm.fullName.trim() || !regForm.studentCode.trim() || !regForm.phone.trim()) {
      setRegError('Vui lòng nhập đầy đủ Họ và tên, Mã số HSSV và Số điện thoại liên hệ.');
      return;
    }

    if (sending) return;
    if (!isValidVietnamPhone(regForm.phone)) {
      setRegError('Số điện thoại không hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }
    if (!building || !roomType || !regForm.gender || (building.gender !== 'Hỗn hợp' && building.gender !== regForm.gender)) {
      setRegError('Vui lòng kiểm tra giới tính và chọn khu còn phòng phù hợp.');
      return;
    }
    setSending(true);
    const created = await submitRegistration({
      fullName: regForm.fullName.trim(),
      studentCode: regForm.studentCode.trim().toUpperCase(),
      gender: regForm.gender,
      className: regForm.className.trim(),
      faculty: regForm.faculty,
      cccd: '',
      phone: regForm.phone.trim(),
      email: regForm.email.trim(),
      hometown: '',
      preferredBuildingId: building.id,
      preferredRoomType: roomType,
      note: regForm.note.trim() || 'Đăng ký trực tuyến từ Trang chủ KTX SmartHub CTECH',
    });

    setSending(false);
    if (!created) {
      setRegError('Chưa gửi được đơn. Kiểm tra số điện thoại, email và kết nối rồi thử lại.');
      return;
    }
    setRegError('');
    setRegSubmitted({
      id: created.id,
      studentCode: created.studentCode,
      fullName: created.fullName,
      roomType: created.preferredRoomType,
    });
    setRegForm((prev) => ({
      ...prev,
      fullName: '',
      studentCode: '',
      phone: '', email: '', className: '', gender: '',
      note: '',
    }));
  };

  return {
    buildings,
    rooms,
    students,
    sampleRooms,
    latestAnnouncements,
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
  };
}
