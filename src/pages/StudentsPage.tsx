import React, { useEffect, useMemo, useState } from "react";
import {
  Users,
  ClipboardList,
  FileSignature,
  Search,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  CalendarPlus,
  FileX2,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  GraduationCap,
  Calendar,
  Building2,
  BedDouble,
  UserCheck,
  Send,
  ShieldAlert,
  Clock,
  Download,
  Save,
} from "lucide-react";
import { exportToCsv } from "../utils/exportCsv";
import { StudentProfileHub } from "../components/student/StudentProfileHub";
import { SlidingTabs } from "../components/motion/MotionPrimitives";
import { useDorm } from "../context/DormContext";
import {
  Card,
  Badge,
  Button,
  Modal,
  Pagination,
  EmptyState,
  ConfirmDialog,
} from "../components/ui";
import { formatCurrency, formatDate, cn } from "../utils/format";
import type {
  Student,
  StudentStatus,
  RegistrationApplication,
  RegistrationStatus,
  Contract,
  ContractStatus,
  RoomType,
} from "../types";

const PAGE_SIZE = 8;

type AdminTab = "students" | "registrations" | "contracts";

const REJECT_REASON_PRESETS = [
  "Hiện tại loại phòng nguyện vọng đã hết chỗ trống.",
  "Thông tin hồ sơ sinh viên chưa đầy đủ, vui lòng bổ sung CCCD/SĐT.",
  "Khu vực tòa nhà đăng ký không phù hợp với phân khu giới tính.",
];

function getStudentStatusBadge(status: StudentStatus) {
  switch (status) {
    case "active":
      return (
        <Badge variant="success" dot>
          Đang ở
        </Badge>
      );
    case "pending":
      return (
        <Badge variant="warning" dot>
          Chờ duyệt
        </Badge>
      );
    case "checked_out":
      return (
        <Badge variant="neutral" dot>
          Đã trả phòng
        </Badge>
      );
    case "suspended":
      return (
        <Badge variant="danger" dot>
          Tạm đình chỉ
        </Badge>
      );
  }
}

function getRegistrationStatusBadge(status: RegistrationStatus) {
  switch (status) {
    case "approved":
      return (
        <Badge variant="success" dot>
          Đã duyệt
        </Badge>
      );
    case "pending":
      return (
        <Badge variant="warning" dot>
          Chờ duyệt
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="danger" dot>
          Từ chối
        </Badge>
      );
  }
}

function getContractStatusBadge(status: ContractStatus) {
  switch (status) {
    case "active":
      return (
        <Badge variant="success" dot>
          Đang hiệu lực
        </Badge>
      );
    case "expiring_soon":
      return (
        <Badge variant="warning" dot>
          Sắp hết hạn
        </Badge>
      );
    case "terminated":
      return (
        <Badge variant="danger" dot>
          Đã thanh lý
        </Badge>
      );
  }
}

function previewAddedMonths(dateStr: string, months: number): string {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1 + months, parts[2]);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

interface StudentFormState {
  studentCode: string;
  fullName: string;
  gender: "Nam" | "Nữ";
  dateOfBirth: string;
  className: string;
  faculty: string;
  cccd: string;
  phone: string;
  email: string;
  hometown: string;
  status: StudentStatus;
}

const EMPTY_STUDENT_FORM: StudentFormState = {
  studentCode: "",
  fullName: "",
  gender: "Nam",
  dateOfBirth: "2006-01-15",
  className: "TT601-K16",
  faculty: "Công nghệ thông tin",
  cccd: "",
  phone: "",
  email: "",
  hometown: "",
  status: "active",
};

interface RegistrationFormState {
  studentCode: string;
  fullName: string;
  gender: "Nam" | "Nữ";
  className: string;
  faculty: string;
  cccd: string;
  phone: string;
  email: string;
  hometown: string;
  preferredBuildingId: string;
  preferredRoomType: RoomType;
  note: string;
}

export const StudentsPage: React.FC = () => {
  const {
    user,
    currentStudent,
    globalSearch,
    buildings,
    rooms,
    students,
    registrations,
    contracts,
    getRoomOccupants,
    getRoomEffectiveStatus,
    getBuildingById,
    getRoomById,
    getStudentById,
    addStudent,
    updateStudent,
    deleteStudent,
    submitRegistration,
    addToast,
    approveRegistration,
    rejectRegistration,
    renewContract,
    terminateContract,
  } = useDorm();

  // Admin active tab
  const [activeTab, setActiveTab] = useState<AdminTab>("students");

  // Tab 1: Students state
  const [studentSearch, setStudentSearch] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState<string>("all");
  const [studentBuildingFilter, setStudentBuildingFilter] =
    useState<string>("all");
  const [studentPage, setStudentPage] = useState(1);

  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentForm, setStudentForm] =
    useState<StudentFormState>(EMPTY_STUDENT_FORM);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  // Tab 2: Registrations state
  const [regSearch, setRegSearch] = useState("");
  const [regStatusFilter, setRegStatusFilter] = useState<string>("all");
  const [isRegModalOpen, setIsRegModalOpen] = useState(false);
  const [regForm, setRegForm] = useState<RegistrationFormState>({
    studentCode: "",
    fullName: "",
    gender: "Nam",
    className: "TT601-K16",
    faculty: "Công nghệ thông tin",
    cccd: "",
    phone: "",
    email: "",
    hometown: "",
    preferredBuildingId: buildings[0]?.id ?? "",
    preferredRoomType: 6,
    note: "",
  });

  // Approve & Reject modals
  const [approvingApp, setApprovingApp] =
    useState<RegistrationApplication | null>(null);
  const [approveRoomId, setApproveRoomId] = useState<string>("");
  const [approveMonths, setApproveMonths] = useState<number>(6);

  const [rejectingApp, setRejectingApp] =
    useState<RegistrationApplication | null>(null);
  const [rejectReason, setRejectReason] = useState<string>("");

  // Tab 3: Contracts state
  const [contractSearch, setContractSearch] = useState("");
  const [contractStatusFilter, setContractStatusFilter] =
    useState<string>("all");
  const [contractPage, setContractPage] = useState(1);

  const [renewingContract, setRenewingContract] = useState<Contract | null>(
    null,
  );
  const [renewMonths, setRenewMonths] = useState<number>(6);

  const [terminatingContract, setTerminatingContract] =
    useState<Contract | null>(null);
  const [terminationNote, setTerminationNote] = useState<string>("");

  // Student Role: Edit Contact state
  const [isEditingContact, setIsEditingContact] = useState(false);
  const [contactForm, setContactForm] = useState({
    phone: currentStudent?.phone ?? "",
    email: currentStudent?.email ?? "",
    hometown: currentStudent?.hometown ?? "",
  });

  // Sync globalSearch from Header quick search
  useEffect(() => {
    if (globalSearch.trim()) {
      setStudentSearch(globalSearch);
      setStudentPage(1);
    }
  }, [globalSearch]);

  useEffect(() => {
    if (currentStudent) {
      setContactForm({
        phone: currentStudent.phone,
        email: currentStudent.email,
        hometown: currentStudent.hometown,
      });
    }
  }, [currentStudent]);

  useEffect(() => {
    if (!regForm.preferredBuildingId && buildings.length > 0) {
      setRegForm((prev) => ({ ...prev, preferredBuildingId: buildings[0].id }));
    }
  }, [buildings, regForm.preferredBuildingId]);

  // Reset pagination when filters change
  useEffect(() => {
    setStudentPage(1);
  }, [studentSearch, studentStatusFilter, studentBuildingFilter]);

  useEffect(() => {
    setContractPage(1);
  }, [contractSearch, contractStatusFilter]);

  // Available rooms for Approval Modal (sorted so preferred building & type appear first!)
  const availableRoomsForApproval = useMemo(() => {
    const list = rooms.filter((r) => {
      if (getRoomEffectiveStatus(r) === "maintenance") return false;
      return getRoomOccupants(r.id).length < r.capacity;
    });
    if (!approvingApp) return list;
    return [...list].sort((a, b) => {
      const aScore =
        (a.buildingId === approvingApp.preferredBuildingId ? 2 : 0) +
        (a.type === approvingApp.preferredRoomType ? 1 : 0);
      const bScore =
        (b.buildingId === approvingApp.preferredBuildingId ? 2 : 0) +
        (b.type === approvingApp.preferredRoomType ? 1 : 0);
      if (bScore !== aScore) return bScore - aScore;
      return a.code.localeCompare(b.code);
    });
  }, [rooms, approvingApp, getRoomEffectiveStatus, getRoomOccupants]);

  // Tab 1 Filtered & Paginated Students
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (studentStatusFilter !== "all" && s.status !== studentStatusFilter)
        return false;
      if (studentBuildingFilter === "unassigned") {
        if (s.roomId !== null) return false;
      } else if (studentBuildingFilter !== "all") {
        const room = s.roomId ? getRoomById(s.roomId) : undefined;
        if (!room || room.buildingId !== studentBuildingFilter) return false;
      }
      if (q) {
        const room = s.roomId ? getRoomById(s.roomId) : undefined;
        const match =
          s.studentCode.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.cccd.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          (room?.code.toLowerCase().includes(q) ?? false);
        if (!match) return false;
      }
      return true;
    });
  }, [
    students,
    studentSearch,
    studentStatusFilter,
    studentBuildingFilter,
    getRoomById,
  ]);

  const studentTotalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / PAGE_SIZE),
  );
  const safeStudentPage = Math.min(Math.max(1, studentPage), studentTotalPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, safeStudentPage]);

  // Tab 2 Filtered Registrations
  const pendingRegCount = useMemo(
    () => registrations.filter((r) => r.status === "pending").length,
    [registrations],
  );

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return [...registrations]
      .filter((app) => {
        if (regStatusFilter !== "all" && app.status !== regStatusFilter)
          return false;
        if (q) {
          const match =
            app.fullName.toLowerCase().includes(q) ||
            app.studentCode.toLowerCase().includes(q) ||
            app.cccd.toLowerCase().includes(q) ||
            app.phone.toLowerCase().includes(q) ||
            app.className.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return b.submittedAt.localeCompare(a.submittedAt);
      });
  }, [registrations, regSearch, regStatusFilter]);

  // Tab 3 Filtered & Paginated Contracts
  const activeContractsCount = useMemo(
    () => contracts.filter((c) => c.status !== "terminated").length,
    [contracts],
  );

  const filteredContracts = useMemo(() => {
    const q = contractSearch.trim().toLowerCase();
    return [...contracts]
      .filter((c) => {
        if (contractStatusFilter !== "all" && c.status !== contractStatusFilter)
          return false;
        if (q) {
          const st = getStudentById(c.studentId);
          const rm = getRoomById(c.roomId);
          const match =
            c.contractCode.toLowerCase().includes(q) ||
            (st?.fullName.toLowerCase().includes(q) ?? false) ||
            (st?.studentCode.toLowerCase().includes(q) ?? false) ||
            (rm?.code.toLowerCase().includes(q) ?? false);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === "expiring_soon" && b.status !== "expiring_soon")
          return -1;
        if (a.status !== "expiring_soon" && b.status === "expiring_soon")
          return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    contracts,
    contractSearch,
    contractStatusFilter,
    getStudentById,
    getRoomById,
  ]);

  const contractTotalPages = Math.max(
    1,
    Math.ceil(filteredContracts.length / PAGE_SIZE),
  );
  const safeContractPage = Math.min(Math.max(1, contractPage), contractTotalPages);
  const paginatedContracts = useMemo(() => {
    const start = (safeContractPage - 1) * PAGE_SIZE;
    return filteredContracts.slice(start, start + PAGE_SIZE);
  }, [filteredContracts, safeContractPage]);

  // Handlers
  const openAddStudentModal = () => {
    setEditingStudent(null);
    setStudentForm(EMPTY_STUDENT_FORM);
    setIsStudentModalOpen(true);
  };

  const openEditStudentModal = (student: Student) => {
    setEditingStudent(student);
    setStudentForm({
      studentCode: student.studentCode,
      fullName: student.fullName,
      gender: student.gender,
      dateOfBirth: student.dateOfBirth,
      className: student.className,
      faculty: student.faculty,
      cccd: student.cccd,
      phone: student.phone,
      email: student.email,
      hometown: student.hometown,
      status: student.status,
    });
    setIsStudentModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.studentCode.trim() || !studentForm.fullName.trim()) return;
    if (editingStudent) {
      updateStudent(editingStudent.id, {
        studentCode: studentForm.studentCode.trim().toUpperCase(),
        fullName: studentForm.fullName.trim(),
        gender: studentForm.gender,
        dateOfBirth: studentForm.dateOfBirth,
        className: studentForm.className.trim(),
        faculty: studentForm.faculty.trim(),
        cccd: studentForm.cccd.trim(),
        phone: studentForm.phone.trim(),
        email: studentForm.email.trim(),
        hometown: studentForm.hometown.trim(),
        status: studentForm.status,
      });
    } else {
      addStudent({
        studentCode: studentForm.studentCode.trim().toUpperCase(),
        fullName: studentForm.fullName.trim(),
        gender: studentForm.gender,
        dateOfBirth: studentForm.dateOfBirth,
        className: studentForm.className.trim(),
        faculty: studentForm.faculty.trim(),
        cccd: studentForm.cccd.trim(),
        phone: studentForm.phone.trim(),
        email: studentForm.email.trim(),
        hometown: studentForm.hometown.trim(),
        roomId: null,
        status: studentForm.status,
      });
    }
    setIsStudentModalOpen(false);
  };

  const openNewRegistrationModal = (prefillStudent?: Student) => {
    if (prefillStudent) {
      setRegForm({
        studentCode: prefillStudent.studentCode,
        fullName: prefillStudent.fullName,
        gender: prefillStudent.gender,
        className: prefillStudent.className,
        faculty: prefillStudent.faculty,
        cccd: prefillStudent.cccd,
        phone: prefillStudent.phone,
        email: prefillStudent.email,
        hometown: prefillStudent.hometown,
        preferredBuildingId: buildings[0]?.id ?? "",
        preferredRoomType: 4,
        note: "",
      });
    } else {
      setRegForm({
        studentCode: "",
        fullName: "",
        gender: "Nam",
        className: "TT601-K16",
        faculty: "Công nghệ thông tin",
        cccd: "",
        phone: "",
        email: "",
        hometown: "",
        preferredBuildingId: buildings[0]?.id ?? "",
        preferredRoomType: 6,
        note: "",
      });
    }
    setIsRegModalOpen(true);
  };

  const [sending, setSending] = useState(false);
  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regForm.studentCode.trim() || !regForm.fullName.trim()) return;
    if (sending) return;
    setSending(true);
    const created = await submitRegistration({
      studentCode: regForm.studentCode.trim().toUpperCase(),
      fullName: regForm.fullName.trim(),
      gender: regForm.gender,
      className: regForm.className.trim(),
      faculty: regForm.faculty.trim(),
      cccd: regForm.cccd.trim(),
      phone: regForm.phone.trim(),
      email: regForm.email.trim(),
      hometown: regForm.hometown.trim(),
      preferredBuildingId:
        regForm.preferredBuildingId || buildings[0]?.id || "",
      preferredRoomType: regForm.preferredRoomType,
      note: regForm.note.trim() || undefined,
    });
    setSending(false);
    if (created) setIsRegModalOpen(false);
  };

  const openApprovalModal = (app: RegistrationApplication) => {
    setApprovingApp(app);
    setApproveMonths(6);
    // Pick best matching available room by default
    const candidate = rooms
      .filter(
        (r) =>
          getRoomEffectiveStatus(r) !== "maintenance" &&
          getRoomOccupants(r.id).length < r.capacity,
      )
      .sort((a, b) => {
        const aScore =
          (a.buildingId === app.preferredBuildingId ? 2 : 0) +
          (a.type === app.preferredRoomType ? 1 : 0);
        const bScore =
          (b.buildingId === app.preferredBuildingId ? 2 : 0) +
          (b.type === app.preferredRoomType ? 1 : 0);
        return bScore - aScore;
      })[0];
    setApproveRoomId(candidate?.id ?? "");
  };

  const handleApproveApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingApp || !approveRoomId) return;
    const ok = approveRegistration(
      approvingApp.id,
      approveRoomId,
      approveMonths,
    );
    if (ok) {
      setApprovingApp(null);
      setApproveRoomId("");
    }
  };

  const handleRejectApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingApp || !rejectReason.trim()) return;
    rejectRegistration(rejectingApp.id, rejectReason.trim());
    setRejectingApp(null);
    setRejectReason("");
  };

  const handleRenewContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewingContract) return;
    renewContract(renewingContract.id, renewMonths);
    setRenewingContract(null);
  };

  const handleTerminateContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminatingContract) return;
    terminateContract(
      terminatingContract.id,
      terminationNote.trim() ||
        "Đã bàn giao đầy đủ tài sản và chìa khóa phòng.",
    );
    setTerminatingContract(null);
    setTerminationNote("");
  };

  const handleSaveContactInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent) return;
    updateStudent(currentStudent.id, {
      phone: contactForm.phone.trim(),
      email: contactForm.email.trim(),
      hometown: contactForm.hometown.trim(),
    });
    setIsEditingContact(false);
  };

  // =========================================================================
  // REGISTRATION MODAL (SHARED BY ADMIN & STUDENT)
  // =========================================================================
  const registrationModal = (
    <Modal
      isOpen={isRegModalOpen}
      onClose={() => setIsRegModalOpen(false)}
      title={
        user?.role === "student"
          ? "Gửi đơn đăng ký nội trú / Xin gia hạn & chuyển phòng"
          : "Tạo đơn đăng ký nội trú mới"
      }
      subtitle="Điền thông tin nguyện vọng tòa nhà và loại phòng để Ban quản lý xét duyệt"
      size="lg"
    >
      <form onSubmit={handleSubmitRegistration} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mã sinh viên *
            </label>
            <input
              type="text"
              required
              readOnly={user?.role === "student"}
              value={regForm.studentCode}
              onChange={(e) =>
                setRegForm({ ...regForm, studentCode: e.target.value })
              }
              placeholder="VD: TT601099"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white read-only:bg-slate-100 dark:read-only:bg-slate-800/60 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Họ và tên *
            </label>
            <input
              type="text"
              required
              readOnly={user?.role === "student"}
              value={regForm.fullName}
              onChange={(e) =>
                setRegForm({ ...regForm, fullName: e.target.value })
              }
              placeholder="Nguyễn Văn A"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white read-only:bg-slate-100 dark:read-only:bg-slate-800/60 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Giới tính *
            </label>
            <select
              value={regForm.gender}
              onChange={(e) =>
                setRegForm({
                  ...regForm,
                  gender: e.target.value as "Nam" | "Nữ",
                })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            >
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Lớp *
            </label>
            <input
              type="text"
              required
              value={regForm.className}
              onChange={(e) =>
                setRegForm({ ...regForm, className: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Khoa *
            </label>
            <input
              type="text"
              required
              value={regForm.faculty}
              onChange={(e) =>
                setRegForm({ ...regForm, faculty: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Số CCCD *
            </label>
            <input
              type="text"
              required
              value={regForm.cccd}
              onChange={(e) => setRegForm({ ...regForm, cccd: e.target.value })}
              placeholder="001206xxxxxx"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Số điện thoại *
            </label>
            <input
              type="text"
              required
              value={regForm.phone}
              onChange={(e) =>
                setRegForm({ ...regForm, phone: e.target.value })
              }
              placeholder="09xxxxxxxx"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Email *
            </label>
            <input
              type="email"
              required
              value={regForm.email}
              onChange={(e) =>
                setRegForm({ ...regForm, email: e.target.value })
              }
              placeholder="sv@tt601-k16.edu.vn"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Quê quán *
            </label>
            <input
              type="text"
              required
              value={regForm.hometown}
              onChange={(e) =>
                setRegForm({ ...regForm, hometown: e.target.value })
              }
              placeholder="Hà Nội"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tòa nhà nguyện vọng *
            </label>
            <select
              value={regForm.preferredBuildingId}
              onChange={(e) =>
                setRegForm({ ...regForm, preferredBuildingId: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            >
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name} ({b.gender})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Loại phòng mong muốn *
            </label>
            <select
              value={regForm.preferredRoomType}
              onChange={(e) =>
                setRegForm({
                  ...regForm,
                  preferredRoomType: Number(e.target.value) as RoomType,
                })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            >
              <option value={4}>Phòng 4 người (CLC)</option>
              <option value={6}>Phòng 6 người (Tiêu chuẩn)</option>
              <option value={8}>Phòng 8 người (Phổ thông)</option>
              <option value={10}>Phòng 10 người (Tiêu chuẩn)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Ghi chú / Nguyện vọng thêm
          </label>
          <textarea
            rows={2}
            value={regForm.note}
            onChange={(e) => setRegForm({ ...regForm, note: e.target.value })}
            placeholder="VD: Mong muốn ở cùng bạn cùng lớp, đăng ký gia hạn học kỳ mới..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsRegModalOpen(false)}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={sending}
            variant="primary"
            icon={<Send className="h-4 w-4" />}
          >
            Gửi đơn đăng ký
          </Button>
        </div>
      </form>
    </Modal>
  );

  // =========================================================================
  // STUDENT VIEW
  // =========================================================================
  if (user?.role === "student") {
    return (
      <StudentProfileHub
        isEditingContact={isEditingContact}
        setIsEditingContact={setIsEditingContact}
        contactForm={contactForm}
        setContactForm={setContactForm}
        handleSaveContactInfo={handleSaveContactInfo}
        openNewRegistrationModal={openNewRegistrationModal}
        getStudentStatusBadge={getStudentStatusBadge}
        getContractStatusBadge={getContractStatusBadge}
        getRegistrationStatusBadge={getRegistrationStatusBadge}
        registrationModal={registrationModal}
      />
    );
  }
  // =========================================================================
  // ADMIN VIEW (3 TABS: SINH VIÊN / ĐƠN ĐĂNG KÝ / HỢP ĐỒNG)
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#111827] dark:text-[#eef0f5]">
            Sinh viên, đăng ký &amp; hợp đồng
          </h1>
          <p className="mt-1.5 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
            Quản lý hồ sơ sinh viên nội trú, xét duyệt đơn đăng ký và gia hạn
            hoặc thanh lý hợp đồng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === "students" && (
            <>
              <Button
                variant="outline"
                icon={<Download className="h-4 w-4" />}
                onClick={() => {
                  exportToCsv(
                    `KTX_SinhVien_${new Date().toISOString().slice(0, 10)}.csv`,
                    [
                      "MSSV",
                      "Họ và tên",
                      "Giới tính",
                      "Ngày sinh",
                      "Lớp",
                      "Khoa",
                      "Phòng",
                      "CCCD",
                      "Điện thoại",
                      "Email",
                      "Quê quán",
                      "Trạng thái",
                    ],
                    students.map((s) => [
                      s.studentCode,
                      s.fullName,
                      s.gender,
                      formatDate(s.dateOfBirth),
                      s.className,
                      s.faculty,
                      s.roomId ? (getRoomById(s.roomId)?.code ?? "") : "Chưa xếp",
                      s.cccd,
                      s.phone,
                      s.email,
                      s.hometown,
                      s.status === "active"
                        ? "Đang ở"
                        : s.status === "pending"
                          ? "Chờ duyệt"
                          : s.status === "checked_out"
                            ? "Đã trả phòng"
                            : "Tạm đình chỉ",
                    ]),
                  );
                  addToast({
                    type: "success",
                    title: "Đã xuất danh sách Sinh viên (.csv)",
                    message: `Đã tải xuống ${students.length} hồ sơ sinh viên chuẩn UTF-8 cho Excel.`,
                  });
                }}
              >
                Xuất Excel
              </Button>
              <Button
                variant="primary"
                icon={<Plus className="h-4 w-4" />}
                onClick={openAddStudentModal}
              >
                Thêm sinh viên
              </Button>
            </>
          )}
          {activeTab === "contracts" && (
            <Button
              variant="outline"
              icon={<Download className="h-4 w-4" />}
              onClick={() => {
                exportToCsv(
                  `KTX_HopDong_${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    "Mã hợp đồng",
                    "Sinh viên",
                    "MSSV",
                    "Phòng",
                    "Ngày bắt đầu",
                    "Ngày kết thúc",
                    "Tiền thuê/tháng (VNĐ)",
                    "Tiền cọc (VNĐ)",
                    "Trạng thái",
                  ],
                  contracts.map((c) => {
                    const st = getStudentById(c.studentId);
                    const rm = getRoomById(c.roomId);
                    return [
                      c.contractCode,
                      st?.fullName ?? "",
                      st?.studentCode ?? "",
                      rm?.code ?? "",
                      formatDate(c.startDate),
                      formatDate(c.endDate),
                      c.monthlyRent,
                      c.deposit,
                      c.status === "active"
                        ? "Đang hiệu lực"
                        : c.status === "expiring_soon"
                          ? "Sắp hết hạn"
                          : "Đã thanh lý",
                    ];
                  }),
                );
                addToast({
                  type: "success",
                  title: "Đã xuất danh sách Hợp đồng (.csv)",
                  message: `Đã tải xuống ${contracts.length} hợp đồng nội trú chuẩn UTF-8 cho Excel.`,
                });
              }}
            >
              Xuất Excel
            </Button>
          )}
          {activeTab === "registrations" && (
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => openNewRegistrationModal()}
            >
              Tạo đơn đăng ký
            </Button>
          )}
        </div>
      </div>

      {/* Animated Sliding Tabs */}
      <SlidingTabs
        layoutId="students-page-tab"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: "students",
            label: "Hồ sơ Sinh viên",
            icon: <Users className="h-4 w-4" />,
            badge: (
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
                {students.length}
              </span>
            ),
          },
          {
            id: "registrations",
            label: "Đơn đăng ký nội trú",
            icon: <ClipboardList className="h-4 w-4" />,
            badge: (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium",
                  pendingRegCount > 0
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-slate-200/80 text-slate-700 dark:bg-white/[0.08] dark:text-slate-300",
                )}
              >
                {pendingRegCount > 0
                  ? `${pendingRegCount} chờ`
                  : registrations.length}
              </span>
            ),
          },
          {
            id: "contracts",
            label: "Quản lý Hợp đồng",
            icon: <FileSignature className="h-4 w-4" />,
            badge: (
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
                {activeContractsCount}/{contracts.length}
              </span>
            ),
          },
        ]}
      />

      {/* =================================================================== */}
      {/* TAB 1: HỒ SƠ SINH VIÊN */}
      {/* =================================================================== */}
      {activeTab === "students" && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <Card padding="sm">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Tìm theo Mã SV, Họ tên, CCCD, SĐT, Lớp hoặc mã phòng..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={studentStatusFilter}
                  onChange={(e) => setStudentStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="active">Đang ở</option>
                  <option value="pending">Chờ duyệt</option>
                  <option value="checked_out">Đã trả phòng</option>
                  <option value="suspended">Tạm đình chỉ</option>
                </select>

                <select
                  value={studentBuildingFilter}
                  onChange={(e) => setStudentBuildingFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Tất cả tòa nhà</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                  <option value="unassigned">Chưa xếp phòng</option>
                </select>
              </div>
            </div>
          </Card>

          {/* Responsive Students Table */}
          <Card padding="none" className="overflow-hidden">
            {paginatedStudents.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={<Users className="h-8 w-8 text-slate-400" />}
                  title="Không tìm thấy hồ sơ sinh viên"
                  description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái / tòa nhà."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openAddStudentModal}
                    >
                      Thêm sinh viên mới
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3.5 px-4">Mã SV</th>
                        <th className="py-3.5 px-4">Họ tên & Email</th>
                        <th className="py-3.5 px-4">Lớp / Khoa</th>
                        <th className="py-3.5 px-4">CCCD & SĐT</th>
                        <th className="py-3.5 px-4">Phòng hiện tại</th>
                        <th className="py-3.5 px-4">Trạng thái</th>
                        <th className="py-3.5 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {paginatedStudents.map((st) => {
                        const rm = st.roomId
                          ? getRoomById(st.roomId)
                          : undefined;
                        const bld = rm
                          ? getBuildingById(rm.buildingId)
                          : undefined;
                        const initials = st.fullName
                          .split(" ")
                          .slice(-2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase();

                        return (
                          <tr
                            key={st.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                              {st.studentCode}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-blue-800 dark:bg-indigo-950 dark:text-indigo-300 font-medium text-xs">
                                  {initials}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                                      {st.fullName}
                                    </p>
                                    <span className="text-[11px] text-slate-400">
                                      ({st.gender})
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                                    {st.email}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {st.className}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                                {st.faculty}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-mono text-xs text-slate-700 dark:text-slate-300">
                                {st.cccd}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {st.phone}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {rm ? (
                                <div>
                                  <span className="inline-flex items-center gap-1 font-medium text-slate-900 dark:text-white">
                                    <BedDouble className="h-3.5 w-3.5 text-blue-600" />
                                    {rm.code}
                                  </span>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Tòa {bld?.code ?? "—"} · Tầng {rm.floor}
                                  </p>
                                </div>
                              ) : (
                                <Badge variant="neutral">Chưa xếp phòng</Badge>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {getStudentStatusBadge(st.status)}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={<Edit3 className="h-3.5 w-3.5" />}
                                  onClick={() => openEditStudentModal(st)}
                                >
                                  Sửa
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  icon={<Trash2 className="h-3.5 w-3.5" />}
                                  onClick={() => setDeletingStudent(st)}
                                >
                                  Xóa
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 pb-4">
                  <Pagination
                    currentPage={safeStudentPage}
                    totalPages={studentTotalPages}
                    totalItems={filteredStudents.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setStudentPage}
                  />
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ĐƠN ĐĂNG KÝ NỘI TRÚ */}
      {/* =================================================================== */}
      {activeTab === "registrations" && (
        <div className="space-y-4">
          <Card padding="sm">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  placeholder="Tìm đơn theo Họ tên, Mã SV, Lớp, SĐT..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: "all", label: "Tất cả" },
                    { key: "pending", label: "Chờ duyệt" },
                    { key: "approved", label: "Đã duyệt" },
                    { key: "rejected", label: "Từ chối" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setRegStatusFilter(item.key)}
                    className={cn(
                      "rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                      regStatusFilter === item.key
                        ? "bg-blue-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {filteredRegistrations.length === 0 ? (
            <Card>
              <EmptyState
                icon={<ClipboardList className="h-8 w-8 text-slate-400" />}
                title="Không có đơn đăng ký nào"
                description="Chưa có đơn đăng ký nội trú phù hợp với bộ lọc hiện tại."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredRegistrations.map((app) => {
                const prefB = getBuildingById(app.preferredBuildingId);
                const assignedRoom = app.assignedRoomId
                  ? getRoomById(app.assignedRoomId)
                  : undefined;

                return (
                  <Card
                    key={app.id}
                    className={cn(
                      "flex flex-col justify-between transition-colors duration-150",
                      app.status === "pending" &&
                        "border-amber-200/90 dark:border-amber-900/60 bg-amber-50/15 dark:bg-amber-950/10",
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-medium text-slate-900 dark:text-white">
                              {app.fullName}
                            </h3>
                            <Badge variant="indigo">{app.studentCode}</Badge>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {app.gender} · Lớp {app.className} · {app.faculty}
                          </p>
                        </div>
                        {getRegistrationStatusBadge(app.status)}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 space-y-1">
                          <p className="text-slate-500 dark:text-slate-400 font-medium">
                            Thông tin liên hệ
                          </p>
                          <p className="text-slate-800 dark:text-slate-200 font-medium">
                            SĐT: {app.phone} · CCCD: {app.cccd}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400 truncate">
                            {app.email} · {app.hometown}
                          </p>
                        </div>
                        <div className="rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 p-2.5 space-y-1">
                          <p className="text-blue-700 dark:text-blue-400 font-medium">
                            Nguyện vọng phòng ở
                          </p>
                          <p className="text-slate-900 dark:text-white font-semibold flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5 text-blue-600" />
                            {prefB?.name ?? "Chưa chọn"}
                          </p>
                          <p className="text-slate-600 dark:text-slate-300">
                            Phòng {app.preferredRoomType} người · Nộp ngày{" "}
                            {formatDate(app.submittedAt)}
                          </p>
                        </div>
                      </div>

                      {app.note && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 italic rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2">
                          “{app.note}”
                        </p>
                      )}

                      {app.status === "approved" && assignedRoom && (
                        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            Đã duyệt và xếp vào phòng {assignedRoom.code} (
                            {getBuildingById(assignedRoom.buildingId)?.name})
                          </span>
                        </div>
                      )}

                      {app.status === "rejected" && app.rejectReason && (
                        <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                          <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>
                            <strong>Lý do từ chối:</strong> {app.rejectReason}
                          </span>
                        </div>
                      )}
                    </div>

                    {app.status === "pending" && (
                      <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<XCircle className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setRejectingApp(app);
                            setRejectReason("");
                          }}
                        >
                          Từ chối
                        </Button>
                        <Button
                          variant="success"
                          size="sm"
                          icon={<UserCheck className="h-3.5 w-3.5" />}
                          onClick={() => openApprovalModal(app)}
                        >
                          Duyệt & Xếp phòng
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: QUẢN LÝ HỢP ĐỒNG */}
      {/* =================================================================== */}
      {activeTab === "contracts" && (
        <div className="space-y-4">
          <Card padding="sm">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={contractSearch}
                  onChange={(e) => setContractSearch(e.target.value)}
                  placeholder="Tìm theo Mã hợp đồng, Tên sinh viên, MSSV hoặc Mã phòng..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>

              <select
                value={contractStatusFilter}
                onChange={(e) => setContractStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
              >
                <option value="all">Tất cả trạng thái HĐ</option>
                <option value="active">Đang hiệu lực</option>
                <option value="expiring_soon">Sắp hết hạn</option>
                <option value="terminated">Đã thanh lý</option>
              </select>
            </div>
          </Card>

          <Card padding="none" className="overflow-hidden">
            {paginatedContracts.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={<FileSignature className="h-8 w-8 text-slate-400" />}
                  title="Không có hợp đồng phù hợp"
                  description="Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm."
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3.5 px-4">Mã HĐ</th>
                        <th className="py-3.5 px-4">Sinh viên</th>
                        <th className="py-3.5 px-4">Phòng</th>
                        <th className="py-3.5 px-4">Thời hạn lưu trú</th>
                        <th className="py-3.5 px-4">Giá thuê / Tiền cọc</th>
                        <th className="py-3.5 px-4">Trạng thái</th>
                        <th className="py-3.5 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {paginatedContracts.map((ct) => {
                        const st = getStudentById(ct.studentId);
                        const rm = getRoomById(ct.roomId);
                        const bld = rm
                          ? getBuildingById(rm.buildingId)
                          : undefined;

                        return (
                          <tr
                            key={ct.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                              {ct.contractCode}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {st?.fullName ?? "Sinh viên đã xóa"}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {st?.studentCode ?? "—"} ·{" "}
                                {st?.className ?? "—"}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-medium text-slate-900 dark:text-white">
                                {rm?.code ?? "—"}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Tòa {bld?.code ?? "—"}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                              <p className="font-medium text-slate-800 dark:text-slate-200">
                                {formatDate(ct.startDate)} →{" "}
                                {formatDate(ct.endDate)}
                              </p>
                              <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                Ký ngày {formatDate(ct.createdAt)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-medium text-slate-900 dark:text-white">
                                {formatCurrency(ct.monthlyRent)}
                                <span className="text-[11px] font-normal text-slate-400">
                                  /th
                                </span>
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Cọc: {formatCurrency(ct.deposit)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              {getContractStatusBadge(ct.status)}
                              {ct.terminationNote && (
                                <p
                                  className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 max-w-[180px] truncate"
                                  title={ct.terminationNote}
                                >
                                  {ct.terminationNote}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {ct.status !== "terminated" ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    icon={
                                      <CalendarPlus className="h-3.5 w-3.5" />
                                    }
                                    onClick={() => {
                                      setRenewingContract(ct);
                                      setRenewMonths(6);
                                    }}
                                  >
                                    Gia hạn
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    icon={<FileX2 className="h-3.5 w-3.5" />}
                                    onClick={() => {
                                      setTerminatingContract(ct);
                                      setTerminationNote("");
                                    }}
                                  >
                                    Thanh lý
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400 italic">
                                  Đã kết thúc
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 pb-4">
                  <Pagination
                    currentPage={safeContractPage}
                    totalPages={contractTotalPages}
                    totalItems={filteredContracts.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setContractPage}
                  />
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* ADD / EDIT STUDENT MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={isStudentModalOpen}
        onClose={() => setIsStudentModalOpen(false)}
        title={
          editingStudent
            ? `Cập nhật hồ sơ · ${editingStudent.studentCode}`
            : "Thêm sinh viên mới"
        }
        subtitle="Nhập đầy đủ thông tin cá nhân và học vụ của sinh viên nội trú"
        size="lg"
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Mã sinh viên *
              </label>
              <input
                type="text"
                required
                value={studentForm.studentCode}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    studentCode: e.target.value,
                  })
                }
                placeholder="VD: TT601030"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Họ và tên *
              </label>
              <input
                type="text"
                required
                value={studentForm.fullName}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, fullName: e.target.value })
                }
                placeholder="Nguyễn Văn An"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Giới tính *
              </label>
              <select
                value={studentForm.gender}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    gender: e.target.value as "Nam" | "Nữ",
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Ngày sinh *
              </label>
              <input
                type="date"
                required
                value={studentForm.dateOfBirth}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    dateOfBirth: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Trạng thái *
              </label>
              <select
                value={studentForm.status}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    status: e.target.value as StudentStatus,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              >
                <option value="active">Đang ở</option>
                <option value="pending">Chờ duyệt / Chờ xếp phòng</option>
                <option value="checked_out">Đã trả phòng</option>
                <option value="suspended">Tạm đình chỉ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Lớp *
              </label>
              <input
                type="text"
                required
                value={studentForm.className}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, className: e.target.value })
                }
                placeholder="TT601-K16"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Khoa *
              </label>
              <input
                type="text"
                required
                value={studentForm.faculty}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, faculty: e.target.value })
                }
                placeholder="Công nghệ thông tin"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Số CCCD *
              </label>
              <input
                type="text"
                required
                value={studentForm.cccd}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, cccd: e.target.value })
                }
                placeholder="001206012345"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Số điện thoại *
              </label>
              <input
                type="text"
                required
                value={studentForm.phone}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, phone: e.target.value })
                }
                placeholder="0912345678"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Email *
              </label>
              <input
                type="email"
                required
                value={studentForm.email}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, email: e.target.value })
                }
                placeholder="sv@tt601-k16.edu.vn"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Quê quán *
            </label>
            <input
              type="text"
              required
              value={studentForm.hometown}
              onChange={(e) =>
                setStudentForm({ ...studentForm, hometown: e.target.value })
              }
              placeholder="VD: Hải Dương"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsStudentModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<Save className="h-4 w-4" />}
            >
              {editingStudent ? "Lưu thay đổi" : "Thêm sinh viên"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Student Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingStudent)}
        onClose={() => setDeletingStudent(null)}
        onConfirm={() => {
          if (deletingStudent) {
            deleteStudent(deletingStudent.id);
            setDeletingStudent(null);
          }
        }}
        title="Xác nhận xóa hồ sơ sinh viên"
        message={
          deletingStudent
            ? `Bạn có chắc chắn muốn xóa hồ sơ sinh viên ${deletingStudent.fullName} (${deletingStudent.studentCode})? Giường nội trú hiện tại (nếu có) sẽ được giải phóng.`
            : ""
        }
        confirmText="Xóa sinh viên"
        variant="danger"
      />

      {/* =================================================================== */}
      {/* APPROVE REGISTRATION & ASSIGN ROOM MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(approvingApp)}
        onClose={() => setApprovingApp(null)}
        title="Duyệt đơn & Xếp phòng nội trú"
        subtitle={
          approvingApp
            ? `${approvingApp.fullName} (${approvingApp.studentCode}) · Nguyện vọng: ${
                getBuildingById(approvingApp.preferredBuildingId)?.name ?? ""
              } · Phòng ${approvingApp.preferredRoomType} người`
            : undefined
        }
        size="md"
      >
        {approvingApp && (
          <form onSubmit={handleApproveApplication} className="space-y-4">
            <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 p-3.5 text-xs text-indigo-900 dark:text-indigo-200">
              Khi phê duyệt, hệ thống sẽ tự động cập nhật hồ sơ sinh viên, xếp
              vào phòng đã chọn và khởi tạo hợp đồng lưu trú mới tương ứng.
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Chọn phòng còn giường trống *
              </label>
              {availableRoomsForApproval.length === 0 ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  Hiện không còn phòng nào trống giường. Vui lòng tạo thêm phòng
                  hoặc thanh lý hợp đồng cũ.
                </p>
              ) : (
                <select
                  required
                  value={approveRoomId}
                  onChange={(e) => setApproveRoomId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                >
                  <option value="">-- Chọn phòng xếp cho sinh viên --</option>
                  {availableRoomsForApproval.map((rm) => {
                    const bld = getBuildingById(rm.buildingId);
                    const free = rm.capacity - getRoomOccupants(rm.id).length;
                    const isPreferred =
                      rm.buildingId === approvingApp.preferredBuildingId &&
                      rm.type === approvingApp.preferredRoomType;
                    return (
                      <option key={rm.id} value={rm.id}>
                        {isPreferred ? "★ " : ""}
                        {rm.code} — {bld?.code} ({bld?.gender}) · Phòng{" "}
                        {rm.type} người · Còn {free} giường ·{" "}
                        {formatCurrency(rm.pricePerMonth)}/th
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Thời hạn hợp đồng lưu trú *
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setApproveMonths(m)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors duration-150",
                      approveMonths === m
                        ? "border-blue-700 bg-indigo-50 dark:bg-indigo-950/50 ring-2 ring-blue-600/20"
                        : "border-slate-200 dark:border-slate-700 hover:border-indigo-300",
                    )}
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {m} tháng
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {m === 6 ? "1 học kỳ tiêu chuẩn" : "Trọn năm học (2 kỳ)"}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setApprovingApp(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="success"
                disabled={!approveRoomId}
                icon={<CheckCircle2 className="h-4 w-4" />}
              >
                Xác nhận duyệt & xếp phòng
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* =================================================================== */}
      {/* REJECT REGISTRATION MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(rejectingApp)}
        onClose={() => setRejectingApp(null)}
        title="Từ chối đơn đăng ký nội trú"
        subtitle={
          rejectingApp
            ? `${rejectingApp.fullName} (${rejectingApp.studentCode})`
            : undefined
        }
        size="md"
      >
        <form onSubmit={handleRejectApplication} className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Chọn nhanh lý do phổ biến:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {REJECT_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-rose-400 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Lý do từ chối cụ thể *
            </label>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Nhập lý do thông báo lại cho sinh viên..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectingApp(null)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="danger"
              icon={<XCircle className="h-4 w-4" />}
            >
              Xác nhận từ chối
            </Button>
          </div>
        </form>
      </Modal>

      {/* =================================================================== */}
      {/* RENEW CONTRACT MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(renewingContract)}
        onClose={() => setRenewingContract(null)}
        title="Gia hạn hợp đồng lưu trú"
        subtitle={
          renewingContract
            ? `Hợp đồng ${renewingContract.contractCode} · ${
                getStudentById(renewingContract.studentId)?.fullName ?? ""
              }`
            : undefined
        }
        size="md"
      >
        {renewingContract && (
          <form onSubmit={handleRenewContract} className="space-y-4">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">
                  Hạn hiện tại:
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {formatDate(renewingContract.endDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">
                  Hạn mới sau gia hạn:
                </span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {formatDate(
                    previewAddedMonths(renewingContract.endDate, renewMonths),
                  )}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Chọn thời gian gia hạn thêm
              </label>
              <div className="grid grid-cols-3 gap-3">
                {[3, 6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRenewMonths(m)}
                    className={cn(
                      "rounded-xl border p-3 text-center transition-colors duration-150",
                      renewMonths === m
                        ? "border-blue-700 bg-indigo-50 dark:bg-indigo-950/50 ring-2 ring-blue-600/20"
                        : "border-slate-200 dark:border-slate-700 hover:border-indigo-300",
                    )}
                  >
                    <p className="text-base font-medium text-slate-900 dark:text-white">
                      +{m} tháng
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {m === 3
                        ? "Học kỳ hè"
                        : m === 6
                          ? "1 học kỳ"
                          : "1 năm học"}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenewingContract(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                icon={<CalendarPlus className="h-4 w-4" />}
              >
                Xác nhận gia hạn
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* =================================================================== */}
      {/* TERMINATE CONTRACT MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(terminatingContract)}
        onClose={() => setTerminatingContract(null)}
        title="Thanh lý hợp đồng & Trả phòng"
        subtitle={
          terminatingContract
            ? `Hợp đồng ${terminatingContract.contractCode} · Phòng ${
                getRoomById(terminatingContract.roomId)?.code ?? ""
              }`
            : undefined
        }
        size="md"
      >
        {terminatingContract && (
          <form onSubmit={handleTerminateContract} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 p-3.5 text-xs text-rose-700 dark:text-rose-300">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <p>
                Thao tác thanh lý sẽ kết thúc hợp đồng của sinh viên{" "}
                <strong>
                  {getStudentById(terminatingContract.studentId)?.fullName}
                </strong>
                , chuyển trạng thái sang <strong>Đã trả phòng</strong> và tự
                động giải phóng 1 giường trống tại phòng{" "}
                <strong>{getRoomById(terminatingContract.roomId)?.code}</strong>
                .
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Ghi chú kiểm kê & bàn giao tài sản *
              </label>
              <textarea
                rows={3}
                required
                value={terminationNote}
                onChange={(e) => setTerminationNote(e.target.value)}
                placeholder="VD: Đã kiểm kê đầy đủ giường, tủ, bàn học, chìa khóa phòng và hoàn trả 100% tiền cọc..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTerminatingContract(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="danger"
                icon={<FileX2 className="h-4 w-4" />}
              >
                Xác nhận thanh lý
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {registrationModal}
    </div>
  );
};

export default StudentsPage;
