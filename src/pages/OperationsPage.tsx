import { todayVN } from '../utils/calendar';
import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  AlertOctagon,
  Award,
  BedDouble,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Droplets,
  Edit3,
  Flame,
  Megaphone,
  Moon,
  Pin,
  PinOff,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wifi,
  Wind,
  Wrench,
  XCircle,
  Zap,
} from "lucide-react";
import {
  Announcement,
  AnnouncementCategory,
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceStatus,
  PassRequestType,
  ViolationSeverity,
} from "../types";
import {
  ConfettiBurst,
  SpotlightTile,
  StudentPageBanner,
} from "../components/student/StudentFx";
import { ThreeUIButton } from "../components/student/ThreeUIShowcaseKit";
import { useDorm } from "../context/DormContext";
import {
  AnimatedNumber,
  EASE_UNSLOP,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
  TRANSITION_FAST,
} from "../components/motion/MotionPrimitives";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  Pagination,
} from "../components/ui";
import {
  cn,
  formatCurrency,
  formatDate,
  formatDateTime,
} from "../utils/format";

const PAGE_SIZE = 8;

const MAINTENANCE_CATEGORIES: MaintenanceCategory[] = [
  "Điện",
  "Nước",
  "Điều hòa / Quạt",
  "Nội thất",
  "Internet / Wifi",
  "Khác",
];

const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  "Quan trọng",
  "Thu phí",
  "Bảo trì",
  "Sự kiện",
  "Nội quy",
];

const VIOLATION_PRESETS = [
  "Về muộn sau giờ giới nghiêm (23h00)",
  "Gây ồn ào ảnh hưởng phòng xung quanh",
  "Sử dụng thiết bị điện công suất lớn trái quy định",
  "Vệ sinh phòng ở không đảm bảo",
  "Tự ý đưa người ngoài vào phòng nội trú",
  "Hút thuốc trong khuôn viên ký túc xá",
];

const TECHNICIAN_SUGGESTIONS = [
  "Anh Trần Minh Tuấn (Tổ Điện nước)",
  "Anh Lê Quốc Bảo (Kỹ thuật CSVC)",
  "Anh Nguyễn Đức Hải (Hạ tầng Mạng)",
  "Tổ Bảo trì KTX - Ca trực",
];

function getMaintenanceStatusMeta(status: MaintenanceStatus) {
  switch (status) {
    case "pending":
      return { label: "Chờ tiếp nhận", variant: "warning" as const, step: 1 };
    case "in_progress":
      return { label: "Đang xử lý", variant: "info" as const, step: 2 };
    case "resolved":
      return { label: "Hoàn thành", variant: "success" as const, step: 3 };
  }
}

function getPriorityMeta(priority: MaintenancePriority) {
  switch (priority) {
    case "high":
      return { label: "Khẩn cấp", variant: "danger" as const };
    case "medium":
      return { label: "Trung bình", variant: "warning" as const };
    case "low":
      return { label: "Thấp", variant: "neutral" as const };
  }
}

function getCategoryIcon(category: MaintenanceCategory) {
  switch (category) {
    case "Điện":
      return <Zap className="h-4 w-4 text-amber-500" />;
    case "Nước":
      return <Droplets className="h-4 w-4 text-sky-500" />;
    case "Điều hòa / Quạt":
      return <Wind className="h-4 w-4 text-cyan-500" />;
    case "Nội thất":
      return <BedDouble className="h-4 w-4 text-blue-600" />;
    case "Internet / Wifi":
      return <Wifi className="h-4 w-4 text-violet-500" />;
    default:
      return <Wrench className="h-4 w-4 text-slate-500" />;
  }
}

function getSeverityMeta(severity: ViolationSeverity) {
  switch (severity) {
    case "reminder":
      return { label: "Nhắc nhở", variant: "info" as const };
    case "warning":
      return { label: "Cảnh cáo", variant: "warning" as const };
    case "disciplinary":
      return { label: "Kỷ luật", variant: "danger" as const };
  }
}

function getAnnouncementCategoryVariant(category: AnnouncementCategory) {
  switch (category) {
    case "Quan trọng":
      return "danger" as const;
    case "Thu phí":
      return "warning" as const;
    case "Bảo trì":
      return "indigo" as const;
    case "Sự kiện":
      return "success" as const;
    case "Nội quy":
      return "info" as const;
  }
}

function formatSmartTimestamp(dateStr: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return formatDate(dateStr);
  }
  return formatDateTime(dateStr);
}

function MaintenanceProgressBar({ status }: { status: MaintenanceStatus }) {
  const steps: { key: MaintenanceStatus; label: string }[] = [
    { key: "pending", label: "Chờ tiếp nhận" },
    { key: "in_progress", label: "Đang xử lý" },
    { key: "resolved", label: "Hoàn thành" },
  ];
  const currentStep = getMaintenanceStatusMeta(status).step;

  return (
    <div className="mt-3.5">
      <div className="grid grid-cols-3 gap-2.5">
        {steps.map((s, idx) => {
          const stepNum = idx + 1;
          const isCompleted =
            stepNum < currentStep || (stepNum === 3 && currentStep === 3);
          const isCurrent = stepNum === currentStep && currentStep < 3;

          return (
            <div key={s.key} className="space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700/80">
                {(isCompleted || isCurrent) && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: 0.48,
                      delay: idx * 0.12,
                      ease: EASE_UNSLOP,
                    }}
                    style={{ transformOrigin: "0% 50%" }}
                    className={cn(
                      "h-full w-full rounded-full",
                      isCompleted
                        ? "bg-emerald-500"
                        : "bg-gradient-to-r from-amber-500 to-amber-400",
                    )}
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium">
                {isCompleted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                ) : isCurrent ? (
                  <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                  </span>
                ) : (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300 dark:border-slate-600" />
                )}
                <span
                  className={cn(
                    isCompleted
                      ? "text-emerald-700 dark:text-emerald-400"
                      : isCurrent
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-slate-400 dark:text-slate-500",
                  )}
                >
                  {s.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OperationsPage() {
  const {
    user,
    currentStudent,
    globalSearch,
    rooms,
    students,
    maintenanceRequests,
    violations,
    announcements,
    passRequests,
    getBuildingById,
    getRoomById,
    getStudentById,
    getRoomOccupants,
    createMaintenanceRequest,
    updateMaintenanceRequest,
    addViolation,
    toggleViolationResolved,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    createPassRequest,
    updatePassRequestStatus,
  } = useDorm();

  const isAdmin = user?.role === "admin";

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    "maintenance" | "passes" | "violations" | "announcements"
  >("maintenance");

  // Tab: Late-Curfew & Visitor Passes state
  const [isNewPassOpen, setIsNewPassOpen] = useState<boolean>(false);
  const [passConfettiKey, setPassConfettiKey] = useState<number>(0);
  const [passForm, setPassForm] = useState<{
    type: PassRequestType;
    date: string;
    expectedTime: string;
    visitorName: string;
    visitorCccd: string;
    reason: string;
  }>({
    type: "late_curfew",
    date: todayVN(),
    expectedTime: "23:45",
    visitorName: "",
    visitorCccd: "",
    reason: "",
  });
  const [passError, setPassError] = useState<string | null>(null);

  // Tab 1: Maintenance state
  const [maintStatus, setMaintStatus] = useState<string>("all");
  const [maintPriority, setMaintPriority] = useState<string>("all");
  const [maintSearch, setMaintSearch] = useState<string>("");
  const [maintPage, setMaintPage] = useState<number>(1);
  const [isNewMaintOpen, setIsNewMaintOpen] = useState<boolean>(false);
  const [newMaintForm, setNewMaintForm] = useState({
    roomId: "",
    studentId: "",
    category: "Điện" as MaintenanceCategory,
    priority: "medium" as MaintenancePriority,
    title: "",
    description: "",
  });
  const [newMaintError, setNewMaintError] = useState<string | null>(null);

  const [editingMaint, setEditingMaint] = useState<MaintenanceRequest | null>(
    null,
  );
  const [editMaintForm, setEditMaintForm] = useState({
    status: "in_progress" as MaintenanceStatus,
    priority: "medium" as MaintenancePriority,
    assignee: "",
    resolutionNote: "",
  });

  // Tab 2: Violations state
  const [violSeverity, setViolSeverity] = useState<string>("all");
  const [violResolved, setViolResolved] = useState<string>("all");
  const [violSearch, setViolSearch] = useState<string>("");
  const [violPage, setViolPage] = useState<number>(1);
  const [isNewViolOpen, setIsNewViolOpen] = useState<boolean>(false);
  const [newViolForm, setNewViolForm] = useState({
    studentId: "",
    roomId: "",
    date: new Date().toISOString().slice(0, 10),
    type: VIOLATION_PRESETS[0],
    severity: "warning" as ViolationSeverity,
    fineAmount: 50000,
    description: "",
  });
  const [newViolError, setNewViolError] = useState<string | null>(null);

  // Tab 3: Announcements state
  const [annCategory, setAnnCategory] = useState<string>("all");
  const [annSearch, setAnnSearch] = useState<string>("");
  const [viewingAnn, setViewingAnn] = useState<Announcement | null>(null);
  const [isAnnModalOpen, setIsAnnModalOpen] = useState<boolean>(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [annForm, setAnnForm] = useState({
    title: "",
    category: "Quan trọng" as AnnouncementCategory,
    content: "",
    pinned: false,
  });
  const [annError, setAnnError] = useState<string | null>(null);
  const [deletingAnn, setDeletingAnn] = useState<Announcement | null>(null);

  // Sync global search from header quick search
  useEffect(() => {
    if (!globalSearch) return;
    const q = globalSearch.toLowerCase();
    const matchesAnnouncement = announcements.some(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q),
    );
    const matchesMaint = maintenanceRequests.some(
      (m) =>
        m.title.toLowerCase().includes(q) || m.code.toLowerCase().includes(q),
    );
    if (matchesAnnouncement && !matchesMaint) {
      setActiveTab("announcements");
      setAnnSearch(globalSearch);
    } else {
      setMaintSearch(globalSearch);
      setAnnSearch(globalSearch);
    }
  }, [globalSearch, announcements, maintenanceRequests]);

  // Scoped datasets by role
  const scopedMaintenance = useMemo(() => {
    if (isAdmin) return maintenanceRequests;
    if (!currentStudent) return [];
    return maintenanceRequests.filter(
      (m) =>
        m.studentId === currentStudent.id ||
        (currentStudent.roomId && m.roomId === currentStudent.roomId),
    );
  }, [isAdmin, maintenanceRequests, currentStudent]);

  const scopedViolations = useMemo(() => {
    if (isAdmin) return violations;
    if (!currentStudent) return [];
    return violations.filter((v) => v.studentId === currentStudent.id);
  }, [isAdmin, violations, currentStudent]);

  const scopedPasses = useMemo(() => {
    if (isAdmin) return passRequests;
    if (!currentStudent) return [];
    return passRequests.filter((p) => p.studentId === currentStudent.id);
  }, [isAdmin, passRequests, currentStudent]);

  const pendingPassesCount = useMemo(
    () => scopedPasses.filter((p) => p.status === "pending").length,
    [scopedPasses],
  );

  const openNewPassModal = () => {
    setPassForm({
      type: "late_curfew",
      date: todayVN(),
      expectedTime: "23:45",
      visitorName: "",
      visitorCccd: "",
      reason: "",
    });
    setPassError(null);
    setIsNewPassOpen(true);
  };

  const handleSubmitPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passForm.date || !passForm.expectedTime.trim()) {
      setPassError("Vui lòng nhập ngày và khung giờ dự kiến.");
      return;
    }
    if (passForm.type === "visitor" && !passForm.visitorName.trim()) {
      setPassError("Vui lòng nhập họ tên người thân / khách lên thăm.");
      return;
    }
    if (!passForm.reason.trim()) {
      setPassError("Vui lòng ghi rõ lý do đăng ký.");
      return;
    }
    const targetStudentId = currentStudent?.id || students[0]?.id || "";
    const targetRoomId = currentStudent?.roomId || rooms[0]?.id || "";
    createPassRequest({
      studentId: targetStudentId,
      roomId: targetRoomId,
      type: passForm.type,
      date: passForm.date,
      expectedTime: passForm.expectedTime.trim(),
      visitorName:
        passForm.type === "visitor" ? passForm.visitorName.trim() : undefined,
      visitorCccd:
        passForm.type === "visitor" && passForm.visitorCccd.trim()
          ? passForm.visitorCccd.trim()
          : undefined,
      reason: passForm.reason.trim(),
    });
    setIsNewPassOpen(false);
    setPassError(null);
    if (!isAdmin) {
      setPassConfettiKey((k) => k + 1);
    }
  };

  // Tab Badges
  const openMaintenanceCount = useMemo(
    () => scopedMaintenance.filter((m) => m.status !== "resolved").length,
    [scopedMaintenance],
  );
  const unresolvedViolationsCount = useMemo(
    () => scopedViolations.filter((v) => !v.resolved).length,
    [scopedViolations],
  );

  // Filtered Maintenance Requests
  const filteredMaintenance = useMemo(() => {
    const q = maintSearch.trim().toLowerCase();
    return scopedMaintenance
      .filter((req) => {
        if (maintStatus !== "all" && req.status !== maintStatus) return false;
        if (maintPriority !== "all" && req.priority !== maintPriority)
          return false;
        if (q) {
          const room = getRoomById(req.roomId);
          const student = getStudentById(req.studentId);
          const haystack = [
            req.code,
            req.title,
            req.description,
            req.category,
            room?.code || "",
            student?.fullName || "",
            req.assignee || "",
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const statusRank: Record<MaintenanceStatus, number> = {
          pending: 0,
          in_progress: 1,
          resolved: 2,
        };
        const prioRank: Record<MaintenancePriority, number> = {
          high: 0,
          medium: 1,
          low: 2,
        };
        if (statusRank[a.status] !== statusRank[b.status]) {
          return statusRank[a.status] - statusRank[b.status];
        }
        if (prioRank[a.priority] !== prioRank[b.priority]) {
          return prioRank[a.priority] - prioRank[b.priority];
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    scopedMaintenance,
    maintStatus,
    maintPriority,
    maintSearch,
    getRoomById,
    getStudentById,
  ]);

  const maintTotalPages = Math.max(
    1,
    Math.ceil(filteredMaintenance.length / PAGE_SIZE),
  );
  const safeMaintPage = Math.min(maintPage, maintTotalPages);
  const paginatedMaintenance = useMemo(() => {
    const start = (safeMaintPage - 1) * PAGE_SIZE;
    return filteredMaintenance.slice(start, start + PAGE_SIZE);
  }, [filteredMaintenance, safeMaintPage]);

  // Filtered Violations
  const filteredViolations = useMemo(() => {
    const q = violSearch.trim().toLowerCase();
    return scopedViolations
      .filter((v) => {
        if (violSeverity !== "all" && v.severity !== violSeverity) return false;
        if (violResolved === "resolved" && !v.resolved) return false;
        if (violResolved === "unresolved" && v.resolved) return false;
        if (q) {
          const student = getStudentById(v.studentId);
          const room = getRoomById(v.roomId);
          const haystack = [
            student?.fullName || "",
            student?.studentCode || "",
            room?.code || "",
            v.type,
            v.description,
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
        return b.date.localeCompare(a.date);
      });
  }, [
    scopedViolations,
    violSeverity,
    violResolved,
    violSearch,
    getStudentById,
    getRoomById,
  ]);

  const violTotalPages = Math.max(
    1,
    Math.ceil(filteredViolations.length / PAGE_SIZE),
  );
  const safeViolPage = Math.min(violPage, violTotalPages);
  const paginatedViolations = useMemo(() => {
    const start = (safeViolPage - 1) * PAGE_SIZE;
    return filteredViolations.slice(start, start + PAGE_SIZE);
  }, [filteredViolations, safeViolPage]);

  // Filtered & Sorted Announcements (Pinned always first)
  const filteredAnnouncements = useMemo(() => {
    const q = annSearch.trim().toLowerCase();
    return announcements
      .filter((a) => {
        if (annCategory !== "all" && a.category !== annCategory) return false;
        if (q) {
          const haystack =
            `${a.title} ${a.content} ${a.author} ${a.category}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [announcements, annCategory, annSearch]);

  // Handlers: Maintenance
  const openNewMaintenanceModal = () => {
    if (!isAdmin && currentStudent) {
      setNewMaintForm({
        roomId: currentStudent.roomId || rooms[0]?.id || "",
        studentId: currentStudent.id,
        category: "Điện",
        priority: "medium",
        title: "",
        description: "",
      });
    } else {
      const firstOccupiedRoom =
        rooms.find((r) => getRoomOccupants(r.id).length > 0) || rooms[0];
      const firstOccupant = firstOccupiedRoom
        ? getRoomOccupants(firstOccupiedRoom.id)[0]
        : students[0];
      setNewMaintForm({
        roomId: firstOccupiedRoom?.id || "",
        studentId: firstOccupant?.id || students[0]?.id || "",
        category: "Điện",
        priority: "medium",
        title: "",
        description: "",
      });
    }
    setNewMaintError(null);
    setIsNewMaintOpen(true);
  };

  const handleMaintRoomChange = (roomId: string) => {
    const occupants = getRoomOccupants(roomId);
    setNewMaintForm((prev) => ({
      ...prev,
      roomId,
      studentId: occupants[0]?.id || prev.studentId,
    }));
  };

  const handleSubmitMaintenance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMaintForm.roomId) {
      setNewMaintError("Vui lòng chọn phòng gặp sự cố.");
      return;
    }
    if (!newMaintForm.title.trim()) {
      setNewMaintError("Vui lòng nhập tiêu đề sự cố.");
      return;
    }
    if (!newMaintForm.description.trim()) {
      setNewMaintError("Vui lòng mô tả chi tiết tình trạng hư hỏng.");
      return;
    }
    createMaintenanceRequest({
      roomId: newMaintForm.roomId,
      studentId:
        newMaintForm.studentId || currentStudent?.id || students[0]?.id || "",
      category: newMaintForm.category,
      priority: newMaintForm.priority,
      title: newMaintForm.title.trim(),
      description: newMaintForm.description.trim(),
    });
    setIsNewMaintOpen(false);
    setNewMaintError(null);
  };

  const openEditMaintenanceModal = (req: MaintenanceRequest) => {
    setEditingMaint(req);
    setEditMaintForm({
      status: req.status,
      priority: req.priority,
      assignee: req.assignee || "",
      resolutionNote: req.resolutionNote || "",
    });
  };

  const handleUpdateMaintenance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaint) return;
    updateMaintenanceRequest(editingMaint.id, {
      status: editMaintForm.status,
      priority: editMaintForm.priority,
      assignee: editMaintForm.assignee.trim() || undefined,
      resolutionNote: editMaintForm.resolutionNote.trim() || undefined,
    });
    setEditingMaint(null);
  };

  // Handlers: Violations
  const openNewViolationModal = () => {
    const activeStudents = students.filter((s) => s.roomId);
    const defaultStudent = activeStudents[0] || students[0];
    setNewViolForm({
      studentId: defaultStudent?.id || "",
      roomId: defaultStudent?.roomId || rooms[0]?.id || "",
      date: new Date().toISOString().slice(0, 10),
      type: VIOLATION_PRESETS[0],
      severity: "warning",
      fineAmount: 50000,
      description: "",
    });
    setNewViolError(null);
    setIsNewViolOpen(true);
  };

  const handleViolStudentChange = (studentId: string) => {
    const student = getStudentById(studentId);
    setNewViolForm((prev) => ({
      ...prev,
      studentId,
      roomId: student?.roomId || prev.roomId,
    }));
  };

  const handleSubmitViolation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newViolForm.studentId) {
      setNewViolError("Vui lòng chọn sinh viên.");
      return;
    }
    if (!newViolForm.type.trim()) {
      setNewViolError("Vui lòng chọn hoặc nhập loại vi phạm.");
      return;
    }
    if (!newViolForm.description.trim()) {
      setNewViolError("Vui lòng nhập mô tả chi tiết biên bản vi phạm.");
      return;
    }
    addViolation({
      studentId: newViolForm.studentId,
      roomId: newViolForm.roomId,
      date: newViolForm.date,
      type: newViolForm.type.trim(),
      description: newViolForm.description.trim(),
      severity: newViolForm.severity,
      fineAmount: Math.max(0, Number(newViolForm.fineAmount) || 0),
      resolved: false,
    });
    setIsNewViolOpen(false);
    setNewViolError(null);
  };

  // Handlers: Announcements
  const openNewAnnouncementModal = () => {
    setEditingAnn(null);
    setAnnForm({
      title: "",
      category: "Quan trọng",
      content: "",
      pinned: false,
    });
    setAnnError(null);
    setIsAnnModalOpen(true);
  };

  const openEditAnnouncementModal = (ann: Announcement) => {
    setEditingAnn(ann);
    setAnnForm({
      title: ann.title,
      category: ann.category,
      content: ann.content,
      pinned: ann.pinned,
    });
    setAnnError(null);
    setIsAnnModalOpen(true);
  };

  const handleSubmitAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annForm.title.trim()) {
      setAnnError("Vui lòng nhập tiêu đề thông báo.");
      return;
    }
    if (!annForm.content.trim()) {
      setAnnError("Vui lòng nhập nội dung thông báo.");
      return;
    }

    if (editingAnn) {
      updateAnnouncement(editingAnn.id, {
        title: annForm.title.trim(),
        category: annForm.category,
        content: annForm.content.trim(),
        pinned: annForm.pinned,
      });
    } else {
      addAnnouncement({
        title: annForm.title.trim(),
        category: annForm.category,
        content: annForm.content.trim(),
        author: user?.name || "Ban Quản lý KTX",
        pinned: annForm.pinned,
      });
    }
    setIsAnnModalOpen(false);
    setEditingAnn(null);
    setAnnError(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Header: Student gets Aurora Banner; Admin stays completely untouched */}
      {!isAdmin ? (
        <StudentPageBanner
          theme="amber"
          badge="Trung tâm hỗ trợ sinh viên 24/7"
          title="Báo hỏng, về muộn & thông báo"
          subtitle="Gửi yêu cầu sửa chữa CSVC, tạo phiếu điện tử xin về muộn / khách thăm có mã QR và theo dõi thông báo Ban quản lý"
          stats={[
            { label: "Phiếu sửa chữa", value: String(scopedMaintenance.length) },
            { label: "Phiếu cổng QR", value: String(scopedPasses.length) },
            { label: "Thông báo KTX", value: String(announcements.length) },
          ]}
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              {activeTab === "passes" ? (
                <ThreeUIButton
                  variant="meridian"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={openNewPassModal}
                >
                  Tạo phiếu về muộn / khách
                </ThreeUIButton>
              ) : (
                <ThreeUIButton
                  variant="meridian"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={openNewMaintenanceModal}
                >
                  Gửi yêu cầu sửa chữa
                </ThreeUIButton>
              )}
            </div>
          }
        />
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#111827] dark:text-[#eef0f5]">
              Sự cố, vi phạm &amp; thông báo
            </h1>
            <p className="mt-1.5 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Tiếp nhận sửa chữa cơ sở vật chất, quản lý biên bản nội quy và đăng
              thông báo toàn khu
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "maintenance" && (
              <Button
                variant="primary"
                icon={<Plus className="h-4 w-4" />}
                onClick={openNewMaintenanceModal}
              >
                Gửi yêu cầu sửa chữa
              </Button>
            )}
            {activeTab === "violations" && (
              <Button
                variant="danger"
                icon={<Plus className="h-4 w-4" />}
                onClick={openNewViolationModal}
              >
                Ghi nhận vi phạm
              </Button>
            )}
            {activeTab === "announcements" && (
              <Button
                variant="primary"
                icon={<Megaphone className="h-4 w-4" />}
                onClick={openNewAnnouncementModal}
              >
                Đăng thông báo mới
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Animated Sliding Tabs */}
      <SlidingTabs
        layoutId="operations-page-tab"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: "maintenance",
            label: "Sự cố & Sửa chữa CSVC",
            icon: <Wrench className="h-4 w-4" />,
            badge: (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium",
                  openMaintenanceCount > 0
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-slate-200/80 text-slate-700 dark:bg-white/[0.08] dark:text-slate-300",
                )}
              >
                {scopedMaintenance.length}
              </span>
            ),
          },
          {
            id: "passes",
            label: "Về muộn & Khách thăm",
            icon: <Moon className="h-4 w-4" />,
            badge: (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium",
                  pendingPassesCount > 0
                    ? "bg-indigo-500/15 text-blue-700 dark:text-blue-300"
                    : "bg-slate-200/80 text-slate-700 dark:bg-white/[0.08] dark:text-slate-300",
                )}
              >
                {scopedPasses.length}
              </span>
            ),
          },
          {
            id: "violations",
            label: "Vi phạm nội quy",
            icon: <ShieldAlert className="h-4 w-4" />,
            badge: (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium",
                  unresolvedViolationsCount > 0
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                )}
              >
                {scopedViolations.length}
              </span>
            ),
          },
          {
            id: "announcements",
            label: "Thông báo chung KTX",
            icon: <Bell className="h-4 w-4" />,
            badge: (
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
                {announcements.length}
              </span>
            ),
          },
        ]}
      />

      {/* =================================================================== */}
      {/* TAB 1: MAINTENANCE & REPAIRS */}
      {/* =================================================================== */}
      {activeTab === "maintenance" && (
        <div className="space-y-4">
          {/* Quick Status Strip */}
          {!isAdmin ? (
            <StaggerGroup className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: "Tổng yêu cầu",
                  value: scopedMaintenance.length,
                  color: "text-slate-900 dark:text-white",
                },
                {
                  label: "Chờ tiếp nhận",
                  value: scopedMaintenance.filter((m) => m.status === "pending")
                    .length,
                  color: "text-amber-600 dark:text-amber-400",
                },
                {
                  label: "Đang xử lý",
                  value: scopedMaintenance.filter(
                    (m) => m.status === "in_progress",
                  ).length,
                  color: "text-blue-700 dark:text-blue-400",
                },
                {
                  label: "Đã hoàn thành",
                  value: scopedMaintenance.filter(
                    (m) => m.status === "resolved",
                  ).length,
                  color: "text-emerald-600 dark:text-emerald-400",
                },
              ].map((stat) => (
                <StaggerItem key={stat.label}>
                  <motion.div
                    whileHover={{ y: -2.5 }}
                    transition={TRANSITION_FAST}
                  >
                    <Card
                      padding="sm"
                      className="transition-shadow hover:shadow-sm"
                    >
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {stat.label}
                      </p>
                      <p
                        className={cn(
                          "mt-1 text-xl font-medium tabular-nums",
                          stat.color,
                        )}
                      >
                        <AnimatedNumber value={stat.value} />
                      </p>
                    </Card>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Card padding="sm">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tổng yêu cầu
                </p>
                <p className="mt-1 text-xl font-medium text-slate-900 dark:text-white">
                  {scopedMaintenance.length}
                </p>
              </Card>
              <Card padding="sm">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Chờ tiếp nhận
                </p>
                <p className="mt-1 text-xl font-medium text-amber-600 dark:text-amber-400">
                  {
                    scopedMaintenance.filter((m) => m.status === "pending")
                      .length
                  }
                </p>
              </Card>
              <Card padding="sm">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Đang xử lý
                </p>
                <p className="mt-1 text-xl font-medium text-blue-700 dark:text-blue-400">
                  {
                    scopedMaintenance.filter((m) => m.status === "in_progress")
                      .length
                  }
                </p>
              </Card>
              <Card padding="sm">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Đã hoàn thành
                </p>
                <p className="mt-1 text-xl font-medium text-emerald-600 dark:text-emerald-400">
                  {
                    scopedMaintenance.filter((m) => m.status === "resolved")
                      .length
                  }
                </p>
              </Card>
            </div>
          )}

          <Card padding="none">
            {/* Filter Toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700/80">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={maintSearch}
                  onChange={(e) => {
                    setMaintSearch(e.target.value);
                    setMaintPage(1);
                  }}
                  placeholder="Tìm mã sự cố, phòng, tiêu đề, kỹ thuật viên..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={maintStatus}
                  onChange={(e) => {
                    setMaintStatus(e.target.value);
                    setMaintPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="pending">Chờ tiếp nhận</option>
                  <option value="in_progress">Đang xử lý</option>
                  <option value="resolved">Hoàn thành</option>
                </select>

                <select
                  value={maintPriority}
                  onChange={(e) => {
                    setMaintPriority(e.target.value);
                    setMaintPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">Tất cả mức ưu tiên</option>
                  <option value="high">Khẩn cấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="low">Thấp</option>
                </select>

                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={openNewMaintenanceModal}
                >
                  Gửi yêu cầu sửa chữa
                </Button>
              </div>
            </div>

            {/* Content: Student Cards vs Admin Table */}
            {paginatedMaintenance.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Wrench className="h-7 w-7" />}
                  title="Chưa có yêu cầu sửa chữa nào"
                  description={
                    isAdmin
                      ? "Không tìm thấy phiếu sự cố phù hợp với bộ lọc hiện tại."
                      : "Phòng của bạn hiện chưa có yêu cầu sửa chữa nào. Nếu gặp sự cố thiết bị, hãy gửi yêu cầu ngay!"
                  }
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openNewMaintenanceModal}
                    >
                      + Gửi yêu cầu sửa chữa
                    </Button>
                  }
                />
              </div>
            ) : !isAdmin ? (
              /* STUDENT VISUAL PROGRESS CARDS */
              <StaggerGroup className="divide-y divide-slate-200 dark:divide-slate-700/80">
                {paginatedMaintenance.map((req) => {
                  const room = getRoomById(req.roomId);
                  const statusMeta = getMaintenanceStatusMeta(req.status);
                  const prioMeta = getPriorityMeta(req.priority);

                  return (
                    <StaggerItem key={req.id}>
                      <motion.div
                        whileHover={{ x: 3 }}
                        transition={TRANSITION_FAST}
                        className="p-5 transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400">
                                {req.code}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {getCategoryIcon(req.category)}
                                {req.category}
                              </span>
                              <Badge variant={prioMeta.variant}>
                                {prioMeta.label}
                              </Badge>
                              <Badge variant={statusMeta.variant} dot>
                                {statusMeta.label}
                              </Badge>
                            </div>

                            <h3 className="text-base font-medium text-slate-900 dark:text-white">
                              {req.title}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                              {req.description}
                            </p>
                          </div>

                          <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right shrink-0">
                            <p className="font-medium text-slate-700 dark:text-slate-200">
                              Phòng {room?.code || "---"}
                            </p>
                            <p className="mt-0.5">
                              Gửi lúc: {formatSmartTimestamp(req.createdAt)}
                            </p>
                          </div>
                        </div>

                        {/* Animated 3-Step Visual Progress Bar */}
                        <MaintenanceProgressBar status={req.status} />

                        {/* Technician Feedback Panel */}
                        {(req.assignee || req.resolutionNote) && (
                          <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.3,
                              delay: 0.14,
                              ease: EASE_UNSLOP,
                            }}
                            className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-sm dark:border-indigo-900/50 dark:bg-indigo-950/30"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-blue-800 dark:text-indigo-300">
                              <span className="inline-flex items-center gap-1.5">
                                <UserCheck className="h-4 w-4" />
                                Phụ trách: {req.assignee || "Tổ Kỹ thuật KTX"}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                Cập nhật: {formatSmartTimestamp(req.updatedAt)}
                              </span>
                            </div>
                            {req.resolutionNote && (
                              <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200">
                                <span className="font-medium">
                                  Phản hồi kỹ thuật:
                                </span>{" "}
                                {req.resolutionNote}
                              </p>
                            )}
                          </motion.div>
                        )}
                      </motion.div>
                    </StaggerItem>
                  );
                })}
              </StaggerGroup>
            ) : (
              /* ADMIN TABLE VIEW */
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-400">
                      <th className="py-3.5 px-4">Mã / Ngày gửi</th>
                      <th className="py-3.5 px-4">Phòng & Người báo</th>
                      <th className="py-3.5 px-4">Sự cố & Danh mục</th>
                      <th className="py-3.5 px-4">Ưu tiên</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4">Phụ trách & Phản hồi</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-700/70">
                    {paginatedMaintenance.map((req) => {
                      const room = getRoomById(req.roomId);
                      const building = room
                        ? getBuildingById(room.buildingId)
                        : undefined;
                      const student = getStudentById(req.studentId);
                      const statusMeta = getMaintenanceStatusMeta(req.status);
                      const prioMeta = getPriorityMeta(req.priority);

                      return (
                        <tr
                          key={req.id}
                          className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <p className="font-mono font-medium text-blue-700 dark:text-blue-400">
                              {req.code}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {formatSmartTimestamp(req.createdAt)}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {room?.code || "---"}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {building?.code}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                              {student?.fullName || "Ban Quản lý"}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 align-top max-w-xs">
                            <div className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {getCategoryIcon(req.category)}
                              {req.category}
                            </div>
                            <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                              {req.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                              {req.description}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <Badge variant={prioMeta.variant}>
                              {prioMeta.label}
                            </Badge>
                          </td>

                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.label}
                            </Badge>
                          </td>

                          <td className="py-3.5 px-4 align-top max-w-xs">
                            {req.assignee ? (
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {req.assignee}
                              </p>
                            ) : (
                              <p className="text-xs italic text-slate-400">
                                Chưa phân công
                              </p>
                            )}
                            {req.resolutionNote && (
                              <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                                {req.resolutionNote}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              icon={<Wrench className="h-3.5 w-3.5" />}
                              onClick={() => openEditMaintenanceModal(req)}
                            >
                              Cập nhật xử lý
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {filteredMaintenance.length > 0 && (
              <div className="px-4 pb-4">
                <Pagination
                  currentPage={safeMaintPage}
                  totalPages={maintTotalPages}
                  totalItems={filteredMaintenance.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setMaintPage}
                />
              </div>
            )}
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1B: LATE-CURFEW & VISITOR PASSES */}
      {/* =================================================================== */}
      {activeTab === "passes" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-medium text-slate-900 dark:text-white">
                {isAdmin
                  ? "Xét duyệt phiếu xin về muộn & đăng ký khách thăm"
                  : "Phiếu điện tử xin về muộn (sau 23:00) & đăng ký người thân thăm"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAdmin
                  ? "Phê duyệt nhanh cho tổ bảo vệ quét mã QR xác thực tại cổng"
                  : "Phiếu được duyệt sẽ cấp mã QR hợp lệ ngay tại đây để quét qua cổng bảo vệ"}
              </p>
            </div>
            {!isAdmin && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={openNewPassModal}
              >
                Tạo phiếu mới
              </Button>
            )}
          </div>

          {scopedPasses.length === 0 ? (
            <Card padding="md">
              <EmptyState
                icon={<Moon className="h-7 w-7 text-blue-600" />}
                title="Chưa có phiếu về muộn hay đăng ký khách thăm nào"
                description="Tạo phiếu điện tử khi cần về sau 23:00 hoặc có phụ huynh / người thân đến thăm tại sảnh KTX."
                action={
                  !isAdmin ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openNewPassModal}
                    >
                      Tạo phiếu ngay
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <StaggerGroup className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {scopedPasses.map((pass) => {
                const st = getStudentById(pass.studentId);
                const rm = getRoomById(pass.roomId);
                const isVisitor = pass.type === "visitor";
                const statusBadge =
                  pass.status === "approved" ? (
                    <Badge variant="success" dot>
                      Đã duyệt · Có QR
                    </Badge>
                  ) : pass.status === "rejected" ? (
                    <Badge variant="danger" dot>
                      Từ chối
                    </Badge>
                  ) : (
                    <Badge variant="warning" dot>
                      Chờ Ban quản lý duyệt
                    </Badge>
                  );

                return (
                  <StaggerItem key={pass.id}>
                    <SpotlightTile
                      className="p-5"
                      spotlightColor={
                        pass.status === "approved"
                          ? "rgba(16, 185, 129, 0.14)"
                          : "rgba(37, 99, 235, 0.12)"
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400">
                              {pass.code}
                            </span>
                            <Badge variant={isVisitor ? "indigo" : "info"}>
                              <span className="inline-flex items-center gap-1">
                                {isVisitor ? (
                                  <Users className="h-3 w-3" />
                                ) : (
                                  <Moon className="h-3 w-3" />
                                )}
                                {isVisitor
                                  ? "Đăng ký khách thăm"
                                  : "Xin về muộn > 23h"}
                              </span>
                            </Badge>
                            {statusBadge}
                          </div>

                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {st?.fullName ?? "Sinh viên"} · Phòng{" "}
                            {rm?.code ?? "---"}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {pass.reason}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Calendar className="h-3.5 w-3.5" />
                              {formatDate(pass.date)}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3.5 w-3.5" />
                              {pass.expectedTime}
                            </span>
                          </div>
                          {isVisitor && pass.visitorName && (
                            <p className="text-xs text-blue-700 dark:text-blue-300">
                              Khách thăm: <strong>{pass.visitorName}</strong>
                              {pass.visitorCccd
                                ? ` · CCCD ${pass.visitorCccd}`
                                : ""}
                            </p>
                          )}
                        </div>

                        {pass.status === "approved" && (
                          <div className="shrink-0 rounded-xl border border-emerald-200 bg-white p-2 text-center shadow-sm dark:border-emerald-800/60">
                            <QRCodeSVG
                              value={`KTX-PASS|${pass.code}|${pass.type}|${rm?.code ?? ""}|${pass.date}`}
                              size={74}
                              level="M"
                              bgColor="#ffffff"
                              fgColor="#0f172a"
                            />
                            <p className="mt-1 inline-flex items-center gap-0.5 font-mono text-[9px] font-medium text-emerald-700">
                              <QrCode className="h-2.5 w-2.5" />
                              QR Cổng
                            </p>
                          </div>
                        )}
                      </div>

                      {pass.reviewNote && (
                        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                          <strong>Phản hồi BQL:</strong> {pass.reviewNote}
                        </div>
                      )}

                      {isAdmin && pass.status === "pending" && (
                        <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <Button
                            variant="outline"
                            size="sm"
                            icon={<XCircle className="h-3.5 w-3.5 text-rose-500" />}
                            onClick={() =>
                              updatePassRequestStatus(
                                pass.id,
                                "rejected",
                                "Không đáp ứng khung giờ quy định của tòa nhà.",
                              )
                            }
                          >
                            Từ chối
                          </Button>
                          <Button
                            variant="success"
                            size="sm"
                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() =>
                              updatePassRequestStatus(
                                pass.id,
                                "approved",
                                "Đã duyệt. Xuất trình mã QR điện tử này tại bàn trực bảo vệ.",
                              )
                            }
                          >
                            Duyệt cấp mã QR
                          </Button>
                        </div>
                      )}
                    </SpotlightTile>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: VIOLATIONS */}
      {/* =================================================================== */}
      {activeTab === "violations" && (
        <div className="space-y-4">
          {!isAdmin ? (
            /* STUDENT VIOLATIONS VIEW */
            scopedViolations.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.36, ease: EASE_UNSLOP }}
              >
                <Card padding="md">
                  <EmptyState
                    icon={
                      <motion.div
                        initial={{ scale: 0.7, rotate: -10 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 240,
                          damping: 16,
                        }}
                      >
                        <Award className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                      </motion.div>
                    }
                    title="Bạn chưa có ghi nhận vi phạm nội quy nào — Tiếp tục phát huy!"
                    description="Chấp hành tốt nội quy ký túc xá giúp duy trì môi trường sống văn minh và được ưu tiên khi xét gia hạn hợp đồng nội trú học kỳ tiếp theo."
                    action={
                      <motion.div
                        whileHover={{ scale: 1.03 }}
                        className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-400/25"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Điểm rèn luyện nội trú: Tốt
                      </motion.div>
                    }
                  />
                </Card>
              </motion.div>
            ) : (
              <StaggerGroup className="space-y-3">
                {scopedViolations.map((v) => {
                  const room = getRoomById(v.roomId);
                  const sevMeta = getSeverityMeta(v.severity);
                  return (
                    <StaggerItem key={v.id}>
                      <motion.div
                        whileHover={{ y: -2 }}
                        transition={TRANSITION_FAST}
                      >
                        <Card padding="md">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={sevMeta.variant} dot>
                                  {sevMeta.label}
                                </Badge>
                                <Badge
                                  variant={v.resolved ? "success" : "warning"}
                                >
                                  {v.resolved
                                    ? "Đã khắc phục"
                                    : "Chưa khắc phục"}
                                </Badge>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  Ngày {formatDate(v.date)} · Phòng{" "}
                                  {room?.code || "---"}
                                </span>
                              </div>
                              <h3 className="text-base font-medium text-slate-900 dark:text-white">
                                {v.type}
                              </h3>
                              <p className="text-sm text-slate-600 dark:text-slate-300">
                                {v.description}
                              </p>
                            </div>
                            {v.fineAmount > 0 && (
                              <div className="rounded-xl bg-rose-50 px-3.5 py-2 text-right dark:bg-rose-950/40 shrink-0">
                                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                  Mức phạt hành chính
                                </p>
                                <p className="text-base font-medium text-rose-700 dark:text-rose-300">
                                  {formatCurrency(v.fineAmount)}
                                </p>
                              </div>
                            )}
                          </div>
                        </Card>
                      </motion.div>
                    </StaggerItem>
                  );
                })}
              </StaggerGroup>
            )
          ) : (
            /* ADMIN VIOLATIONS VIEW */
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tổng biên bản
                  </p>
                  <p className="mt-1 text-xl font-medium text-slate-900 dark:text-white">
                    {violations.length}
                  </p>
                </Card>
                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Chưa khắc phục
                  </p>
                  <p className="mt-1 text-xl font-medium text-amber-600 dark:text-amber-400">
                    {violations.filter((v) => !v.resolved).length}
                  </p>
                </Card>
                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Mức Kỷ luật
                  </p>
                  <p className="mt-1 text-xl font-medium text-rose-600 dark:text-rose-400">
                    {
                      violations.filter((v) => v.severity === "disciplinary")
                        .length
                    }
                  </p>
                </Card>
                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tổng mức phạt
                  </p>
                  <p className="mt-1 text-xl font-medium text-blue-700 dark:text-blue-400">
                    {formatCurrency(
                      violations.reduce((s, v) => s + v.fineAmount, 0),
                    )}
                  </p>
                </Card>
              </div>

              <Card padding="none">
                <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700/80">
                  <div className="relative flex-1 max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={violSearch}
                      onChange={(e) => {
                        setViolSearch(e.target.value);
                        setViolPage(1);
                      }}
                      placeholder="Tìm tên SV, mã SV, phòng, lỗi vi phạm..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={violSeverity}
                      onChange={(e) => {
                        setViolSeverity(e.target.value);
                        setViolPage(1);
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="all">Tất cả mức độ</option>
                      <option value="reminder">Nhắc nhở</option>
                      <option value="warning">Cảnh cáo</option>
                      <option value="disciplinary">Kỷ luật</option>
                    </select>

                    <select
                      value={violResolved}
                      onChange={(e) => {
                        setViolResolved(e.target.value);
                        setViolPage(1);
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="all">Tất cả trạng thái</option>
                      <option value="unresolved">Chưa khắc phục</option>
                      <option value="resolved">Đã khắc phục</option>
                    </select>

                    <Button
                      variant="danger"
                      size="sm"
                      icon={<Plus className="h-4 w-4" />}
                      onClick={openNewViolationModal}
                    >
                      Ghi nhận vi phạm
                    </Button>
                  </div>
                </div>

                {paginatedViolations.length === 0 ? (
                  <div className="p-5">
                    <EmptyState
                      icon={<ShieldCheck className="h-7 w-7" />}
                      title="Không có biên bản vi phạm phù hợp"
                      description="Thay đổi bộ lọc tìm kiếm hoặc ghi nhận vi phạm mới khi phát sinh."
                    />
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-400">
                            <th className="py-3.5 px-4">Ngày</th>
                            <th className="py-3.5 px-4">Sinh viên</th>
                            <th className="py-3.5 px-4">Phòng</th>
                            <th className="py-3.5 px-4">Nội dung vi phạm</th>
                            <th className="py-3.5 px-4">Mức độ</th>
                            <th className="py-3.5 px-4 text-right">Mức phạt</th>
                            <th className="py-3.5 px-4">Trạng thái</th>
                            <th className="py-3.5 px-4 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-700/70">
                          {paginatedViolations.map((v) => {
                            const student = getStudentById(v.studentId);
                            const room = getRoomById(v.roomId);
                            const sevMeta = getSeverityMeta(v.severity);

                            return (
                              <tr
                                key={v.id}
                                className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                              >
                                <td className="py-3.5 px-4 align-top whitespace-nowrap text-slate-600 dark:text-slate-300">
                                  {formatDate(v.date)}
                                </td>
                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {student?.fullName || "Không xác định"}
                                  </p>
                                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                    {student?.studentCode || "---"}
                                  </p>
                                </td>
                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                    {room?.code || "---"}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 align-top max-w-sm">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {v.type}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    {v.description}
                                  </p>
                                </td>
                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                  <Badge variant={sevMeta.variant} dot>
                                    {sevMeta.label}
                                  </Badge>
                                </td>
                                <td className="py-3.5 px-4 align-top text-right whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">
                                  {v.fineAmount > 0
                                    ? formatCurrency(v.fineAmount)
                                    : "Không phạt"}
                                </td>
                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                  <Badge
                                    variant={v.resolved ? "success" : "warning"}
                                    dot
                                  >
                                    {v.resolved
                                      ? "Đã khắc phục"
                                      : "Chưa khắc phục"}
                                  </Badge>
                                </td>
                                <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                                  <Button
                                    variant={v.resolved ? "outline" : "success"}
                                    size="sm"
                                    icon={
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                    }
                                    onClick={() =>
                                      toggleViolationResolved(v.id)
                                    }
                                  >
                                    {v.resolved ? "Mở lại" : "Đã khắc phục"}
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="px-4 pb-4">
                      <Pagination
                        currentPage={safeViolPage}
                        totalPages={violTotalPages}
                        totalItems={filteredViolations.length}
                        pageSize={PAGE_SIZE}
                        onPageChange={setViolPage}
                      />
                    </div>
                  </>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: DORMITORY ANNOUNCEMENTS */}
      {/* =================================================================== */}
      {activeTab === "announcements" && (
        <div className="space-y-4">
          {/* Category Pills & Search */}
          <Card padding="md">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {["all", ...ANNOUNCEMENT_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAnnCategory(cat)}
                    className={cn(
                      "rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                      annCategory === cat
                        ? "bg-blue-700 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700",
                    )}
                  >
                    {cat === "all" ? "Tất cả" : cat}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={annSearch}
                    onChange={(e) => setAnnSearch(e.target.value)}
                    placeholder="Tìm thông báo KTX..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
                  />
                </div>
                {isAdmin && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Plus className="h-4 w-4" />}
                    onClick={openNewAnnouncementModal}
                  >
                    Đăng thông báo mới
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* Announcements Feed */}
          {filteredAnnouncements.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={<Megaphone className="h-7 w-7" />}
                title="Không có thông báo nào phù hợp"
                description="Thử chọn danh mục khác hoặc xóa từ khóa tìm kiếm."
              />
            </Card>
          ) : !isAdmin ? (
            <StaggerGroup className="grid grid-cols-1 gap-4">
              {filteredAnnouncements.map((ann) => (
                <StaggerItem key={ann.id}>
                  <motion.div
                    whileHover={{ y: -3 }}
                    transition={TRANSITION_FAST}
                  >
                    <Card
                      padding="none"
                      className={cn(
                        "group cursor-pointer transition-shadow hover:shadow-md",
                        ann.pinned &&
                          "border-l-4 border-l-blue-700 bg-indigo-50/35 dark:border-l-blue-400 dark:bg-indigo-950/20",
                      )}
                    >
                      <div
                        className="p-5"
                        onClick={() => setViewingAnn(ann)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setViewingAnn(ann);
                          }
                        }}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-2 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {ann.pinned && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2.5 py-0.5 text-[11px] font-medium text-white">
                                  <Pin className="h-3 w-3" />
                                  Đã ghim
                                </span>
                              )}
                              <Badge
                                variant={getAnnouncementCategoryVariant(
                                  ann.category,
                                )}
                              >
                                {ann.category}
                              </Badge>
                              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatSmartTimestamp(ann.createdAt)}
                              </span>
                            </div>

                            <h3 className="text-base font-medium text-slate-900 transition-colors group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                              {ann.title}
                            </h3>

                            <p className="line-clamp-3 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">
                              {ann.content}
                            </p>

                            <div className="flex items-center justify-between pt-1">
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                Đăng bởi:{" "}
                                <strong className="text-slate-700 dark:text-slate-300">
                                  {ann.author}
                                </strong>
                              </span>
                              <span className="text-xs font-medium text-blue-700 transition-transform group-hover:translate-x-0.5 dark:text-blue-400">
                                Xem chi tiết →
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredAnnouncements.map((ann) => (
                <Card
                  key={ann.id}
                  padding="none"
                  className={cn(
                    "cursor-pointer transition hover:shadow-md",
                    ann.pinned &&
                      "border-l-4 border-l-blue-700 bg-indigo-50/35 dark:border-l-blue-400 dark:bg-indigo-950/20",
                  )}
                >
                  <div
                    className="p-5"
                    onClick={() => setViewingAnn(ann)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setViewingAnn(ann);
                      }
                    }}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {ann.pinned && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2.5 py-0.5 text-[11px] font-medium text-white">
                              <Pin className="h-3 w-3" />
                              Đã ghim
                            </span>
                          )}
                          <Badge
                            variant={getAnnouncementCategoryVariant(
                              ann.category,
                            )}
                          >
                            {ann.category}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatSmartTimestamp(ann.createdAt)}
                          </span>
                        </div>

                        <h3 className="text-base font-medium text-slate-900 group-hover:text-blue-700 dark:text-white">
                          {ann.title}
                        </h3>

                        <p className="line-clamp-3 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">
                          {ann.content}
                        </p>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Đăng bởi:{" "}
                            <strong className="text-slate-700 dark:text-slate-300">
                              {ann.author}
                            </strong>
                          </span>
                          <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                            Xem chi tiết →
                          </span>
                        </div>
                      </div>

                      {isAdmin && (
                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={
                              ann.pinned ? (
                                <PinOff className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                              ) : (
                                <Pin className="h-4 w-4" />
                              )
                            }
                            onClick={() =>
                              updateAnnouncement(ann.id, {
                                pinned: !ann.pinned,
                              })
                            }
                            title={ann.pinned ? "Bỏ ghim" : "Ghim lên đầu"}
                          >
                            {ann.pinned ? "Bỏ ghim" : "Ghim"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Edit3 className="h-4 w-4" />}
                            onClick={() => openEditAnnouncementModal(ann)}
                            title="Chỉnh sửa"
                          >
                            Sửa
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Trash2 className="h-4 w-4 text-rose-500" />}
                            onClick={() => setDeletingAnn(ann)}
                            title="Xóa thông báo"
                          >
                            Xóa
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CREATE MAINTENANCE REQUEST */}
      {/* =================================================================== */}
      <Modal
        isOpen={isNewMaintOpen}
        onClose={() => setIsNewMaintOpen(false)}
        title="Gửi yêu cầu sửa chữa cơ sở vật chất"
        subtitle="Mô tả rõ sự cố để Tổ Kỹ thuật KTX tiếp nhận và xử lý nhanh nhất"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="outline" onClick={() => setIsNewMaintOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              icon={<Wrench className="h-4 w-4" />}
              onClick={handleSubmitMaintenance}
            >
              Gửi yêu cầu
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSubmitMaintenance} className="space-y-4">
          {newMaintError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {newMaintError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Phòng gặp sự cố
              </label>
              {!isAdmin && currentStudent?.roomId ? (
                <div className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Phòng {getRoomById(currentStudent.roomId)?.code} —{" "}
                  {
                    getBuildingById(
                      getRoomById(currentStudent.roomId)?.buildingId || "",
                    )?.name
                  }
                </div>
              ) : (
                <select
                  value={newMaintForm.roomId}
                  onChange={(e) => handleMaintRoomChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      Phòng {r.code} — {getBuildingById(r.buildingId)?.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {isAdmin ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Sinh viên báo cáo
                </label>
                <select
                  value={newMaintForm.studentId}
                  onChange={(e) =>
                    setNewMaintForm((prev) => ({
                      ...prev,
                      studentId: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.studentCode} — {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Người gửi yêu cầu
                </label>
                <div className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {currentStudent?.fullName} ({currentStudent?.studentCode})
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Danh mục sự cố
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {MAINTENANCE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setNewMaintForm((prev) => ({ ...prev, category: cat }))
                  }
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                    newMaintForm.category === cat
                      ? "border-blue-700 bg-indigo-50 text-blue-800 dark:border-blue-400 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                  )}
                >
                  {getCategoryIcon(cat)}
                  <span>{cat}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Mức độ ưu tiên
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  {
                    value: "low",
                    label: "Thấp",
                    desc: "Không ảnh hưởng sinh hoạt",
                  },
                  {
                    value: "medium",
                    label: "Trung bình",
                    desc: "Cần xử lý trong 24-48h",
                  },
                  {
                    value: "high",
                    label: "Khẩn cấp",
                    desc: "Rò điện/nước, hỏng nặng",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setNewMaintForm((prev) => ({
                      ...prev,
                      priority: opt.value,
                    }))
                  }
                  className={cn(
                    "rounded-xl border p-2.5 text-left transition",
                    newMaintForm.priority === opt.value
                      ? opt.value === "high"
                        ? "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                        : opt.value === "medium"
                          ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                          : "border-blue-600 bg-indigo-50 text-blue-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                  )}
                >
                  <p className="text-xs font-medium flex items-center gap-1">
                    {opt.value === "high" && (
                      <Flame className="h-3.5 w-3.5 text-rose-500" />
                    )}
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-80">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tiêu đề sự cố *
            </label>
            <input
              type="text"
              value={newMaintForm.title}
              onChange={(e) =>
                setNewMaintForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="VD: Bóng đèn tuýp khu vực học tập bị nhấp nháy..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Mô tả chi tiết *
            </label>
            <textarea
              rows={3}
              value={newMaintForm.description}
              onChange={(e) =>
                setNewMaintForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Ghi rõ vị trí trong phòng, thời điểm phát sinh và khung giờ thuận tiện để kỹ thuật viên qua kiểm tra..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </form>
      </Modal>

      {/* =================================================================== */}
      {/* MODAL: ADMIN UPDATE MAINTENANCE REQUEST */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(editingMaint)}
        onClose={() => setEditingMaint(null)}
        title="Cập nhật tiến độ xử lý sự cố"
        subtitle={
          editingMaint
            ? `${editingMaint.code} · Phòng ${getRoomById(editingMaint.roomId)?.code || "---"} · ${editingMaint.category}`
            : undefined
        }
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="outline" onClick={() => setEditingMaint(null)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={handleUpdateMaintenance}
            >
              Lưu cập nhật
            </Button>
          </div>
        }
      >
        {editingMaint && (
          <form onSubmit={handleUpdateMaintenance} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-700 dark:bg-slate-800/70">
              <p className="font-medium text-slate-900 dark:text-white">
                {editingMaint.title}
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {editingMaint.description}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Người báo:{" "}
                {getStudentById(editingMaint.studentId)?.fullName || "---"} ·
                Gửi lúc: {formatSmartTimestamp(editingMaint.createdAt)}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Trạng thái xử lý
                </label>
                <select
                  value={editMaintForm.status}
                  onChange={(e) =>
                    setEditMaintForm((prev) => ({
                      ...prev,
                      status: e.target.value as MaintenanceStatus,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="pending">Chờ tiếp nhận</option>
                  <option value="in_progress">Đang xử lý</option>
                  <option value="resolved">Hoàn thành</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Mức độ ưu tiên
                </label>
                <select
                  value={editMaintForm.priority}
                  onChange={(e) =>
                    setEditMaintForm((prev) => ({
                      ...prev,
                      priority: e.target.value as MaintenancePriority,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="low">Thấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="high">Khẩn cấp</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kỹ thuật viên phụ trách
              </label>
              <input
                type="text"
                value={editMaintForm.assignee}
                onChange={(e) =>
                  setEditMaintForm((prev) => ({
                    ...prev,
                    assignee: e.target.value,
                  }))
                }
                placeholder="Nhập tên kỹ thuật viên hoặc tổ trực..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TECHNICIAN_SUGGESTIONS.map((tech) => (
                  <button
                    key={tech}
                    type="button"
                    onClick={() =>
                      setEditMaintForm((prev) => ({ ...prev, assignee: tech }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 transition hover:border-indigo-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {tech}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Ghi chú xử lý / Phản hồi cho sinh viên
              </label>
              <textarea
                rows={3}
                value={editMaintForm.resolutionNote}
                onChange={(e) =>
                  setEditMaintForm((prev) => ({
                    ...prev,
                    resolutionNote: e.target.value,
                  }))
                }
                placeholder="VD: Đã thay bóng đèn mới và kiểm tra aptomat hoạt động ổn định."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </form>
        )}
      </Modal>

      {/* =================================================================== */}
      {/* MODAL: ADMIN ADD VIOLATION */}
      {/* =================================================================== */}
      <Modal
        isOpen={isNewViolOpen}
        onClose={() => setIsNewViolOpen(false)}
        title="Ghi nhận biên bản vi phạm nội quy"
        subtitle="Lưu hồ sơ rèn luyện nội trú và mức độ xử lý đối với sinh viên"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="outline" onClick={() => setIsNewViolOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              icon={<AlertOctagon className="h-4 w-4" />}
              onClick={handleSubmitViolation}
            >
              Lưu biên bản vi phạm
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSubmitViolation} className="space-y-4">
          {newViolError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {newViolError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Chọn sinh viên vi phạm
              </label>
              <select
                value={newViolForm.studentId}
                onChange={(e) => handleViolStudentChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.studentCode} — {s.fullName}{" "}
                    {s.roomId
                      ? `(Phòng ${getRoomById(s.roomId)?.code})`
                      : "(Chưa có phòng)"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Ngày ghi nhận
              </label>
              <input
                type="date"
                value={newViolForm.date}
                onChange={(e) =>
                  setNewViolForm((prev) => ({ ...prev, date: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Loại vi phạm (chọn nhanh hoặc nhập tùy chỉnh)
            </label>
            <input
              type="text"
              value={newViolForm.type}
              onChange={(e) =>
                setNewViolForm((prev) => ({ ...prev, type: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {VIOLATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setNewViolForm((prev) => ({ ...prev, type: preset }))
                  }
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs transition",
                    newViolForm.type === preset
                      ? "border-blue-600 bg-indigo-50 font-semibold text-blue-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Mức độ xử lý
              </label>
              <select
                value={newViolForm.severity}
                onChange={(e) => {
                  const sev = e.target.value as ViolationSeverity;
                  setNewViolForm((prev) => ({
                    ...prev,
                    severity: sev,
                    fineAmount:
                      sev === "reminder"
                        ? 0
                        : sev === "warning"
                          ? 50000
                          : 200000,
                  }));
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="reminder">Nhắc nhở</option>
                <option value="warning">Cảnh cáo</option>
                <option value="disciplinary">Kỷ luật</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Mức phạt hành chính (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={newViolForm.fineAmount}
                onChange={(e) =>
                  setNewViolForm((prev) => ({
                    ...prev,
                    fineAmount: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Mô tả chi tiết biên bản *
            </label>
            <textarea
              rows={3}
              value={newViolForm.description}
              onChange={(e) =>
                setNewViolForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Ghi rõ thời điểm kiểm tra, diễn biến sự việc và cam kết của sinh viên..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </form>
      </Modal>

      {/* =================================================================== */}
      {/* MODAL: ADD / EDIT ANNOUNCEMENT (ADMIN) */}
      {/* =================================================================== */}
      <Modal
        isOpen={isAnnModalOpen}
        onClose={() => {
          setIsAnnModalOpen(false);
          setEditingAnn(null);
        }}
        title={
          editingAnn ? "Chỉnh sửa thông báo KTX" : "Đăng thông báo mới toàn KTX"
        }
        subtitle="Thông báo sẽ hiển thị ngay lập tức trên bảng tin của tất cả sinh viên nội trú"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => {
                setIsAnnModalOpen(false);
                setEditingAnn(null);
              }}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              icon={<Megaphone className="h-4 w-4" />}
              onClick={handleSubmitAnnouncement}
            >
              {editingAnn ? "Lưu thay đổi" : "Đăng thông báo"}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSubmitAnnouncement} className="space-y-4">
          {annError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {annError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tiêu đề thông báo *
            </label>
            <input
              type="text"
              value={annForm.title}
              onChange={(e) =>
                setAnnForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="VD: Thông báo lịch đóng tiền phòng & điện nước tháng 12/2026"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Danh mục
              </label>
              <select
                value={annForm.category}
                onChange={(e) =>
                  setAnnForm((prev) => ({
                    ...prev,
                    category: e.target.value as AnnouncementCategory,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={annForm.pinned}
                  onChange={(e) =>
                    setAnnForm((prev) => ({
                      ...prev,
                      pinned: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <Pin className="h-4 w-4 text-blue-600" />
                Ghim thông báo lên đầu trang
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Nội dung chi tiết *
            </label>
            <textarea
              rows={6}
              value={annForm.content}
              onChange={(e) =>
                setAnnForm((prev) => ({ ...prev, content: e.target.value }))
              }
              placeholder="Nhập đầy đủ thông tin, thời gian áp dụng, hướng dẫn thực hiện cho sinh viên..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </form>
      </Modal>

      {/* =================================================================== */}
      {/* MODAL: VIEW ANNOUNCEMENT DETAIL */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(viewingAnn)}
        onClose={() => setViewingAnn(null)}
        title="Chi tiết thông báo ký túc xá"
        size="lg"
        footer={
          viewingAnn && (
            <div className="flex w-full items-center justify-between gap-2">
              {isAdmin ? (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Edit3 className="h-4 w-4" />}
                    onClick={() => {
                      const target = viewingAnn;
                      setViewingAnn(null);
                      openEditAnnouncementModal(target);
                    }}
                  >
                    Chỉnh sửa
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Ban Quản lý Ký túc xá · KTX SmartHub
                </span>
              )}
              <Button variant="primary" onClick={() => setViewingAnn(null)}>
                Đã hiểu
              </Button>
            </div>
          )
        }
      >
        {viewingAnn && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {viewingAnn.pinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2.5 py-0.5 text-xs font-medium text-white">
                  <Pin className="h-3 w-3" />
                  Thông báo ghim
                </span>
              )}
              <Badge
                variant={getAnnouncementCategoryVariant(viewingAnn.category)}
              >
                {viewingAnn.category}
              </Badge>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {formatSmartTimestamp(viewingAnn.createdAt)}
              </span>
            </div>

            <h2 className="text-xl font-medium leading-snug text-slate-900 dark:text-white">
              {viewingAnn.title}
            </h2>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-sm leading-relaxed text-slate-700 whitespace-pre-line dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              {viewingAnn.content}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <AlertCircle className="h-4 w-4 text-blue-600" />
              <span>
                Người phát hành:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {viewingAnn.author}
                </strong>
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* =================================================================== */}
      {/* MODAL: CREATE LATE-CURFEW / VISITOR PASS */}
      {/* =================================================================== */}
      <Modal
        isOpen={isNewPassOpen}
        onClose={() => setIsNewPassOpen(false)}
        title="Tạo phiếu xin về muộn / Đăng ký khách thăm"
        subtitle="Phiếu được duyệt sẽ tự động sinh mã QR xác thực qua cổng bảo vệ KTX"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="outline" onClick={() => setIsNewPassOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={handleSubmitPass}
            >
              Gửi phiếu ngay
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSubmitPass} className="space-y-4">
          {passError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              {passError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Loại phiếu đăng ký
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: "late_curfew" as const,
                    label: "Xin về muộn (> 23:00)",
                    icon: Moon,
                  },
                  {
                    id: "visitor" as const,
                    label: "Đăng ký khách thăm",
                    icon: Users,
                  },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = passForm.type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setPassForm((prev) => ({
                        ...prev,
                        type: opt.id,
                        expectedTime:
                          opt.id === "visitor" ? "09:00 - 11:00" : "23:45",
                      }))
                    }
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition",
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-200"
                        : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ngày áp dụng *
              </label>
              <input
                type="date"
                value={passForm.date}
                onChange={(e) =>
                  setPassForm((prev) => ({ ...prev, date: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {passForm.type === "visitor"
                  ? "Khung giờ thăm *"
                  : "Giờ dự kiến về *"}
              </label>
              <input
                type="text"
                value={passForm.expectedTime}
                onChange={(e) =>
                  setPassForm((prev) => ({
                    ...prev,
                    expectedTime: e.target.value,
                  }))
                }
                placeholder={
                  passForm.type === "visitor" ? "09:00 - 11:00" : "23:45"
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {passForm.type === "visitor" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Họ tên khách / phụ huynh *
                </label>
                <input
                  type="text"
                  value={passForm.visitorName}
                  onChange={(e) =>
                    setPassForm((prev) => ({
                      ...prev,
                      visitorName: e.target.value,
                    }))
                  }
                  placeholder="VD: Nguyễn Văn A (Phụ huynh)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Số CCCD khách (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={passForm.visitorCccd}
                  onChange={(e) =>
                    setPassForm((prev) => ({
                      ...prev,
                      visitorCccd: e.target.value,
                    }))
                  }
                  placeholder="0010xxxxxxxx"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Lý do chi tiết *
            </label>
            <textarea
              rows={3}
              value={passForm.reason}
              onChange={(e) =>
                setPassForm((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="VD: Hoàn thiện đồ án tại phòng Lab, đi làm thêm ca tối, hoặc phụ huynh lên thăm..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </form>
      </Modal>

      <ConfettiBurst
        burstKey={passConfettiKey}
        label="Đã gửi phiếu điện tử tới Ban Quản lý!"
      />

      {/* =================================================================== */}
      {/* CONFIRM DELETE ANNOUNCEMENT */}
      {/* =================================================================== */}
      <ConfirmDialog
        isOpen={Boolean(deletingAnn)}
        onClose={() => setDeletingAnn(null)}
        onConfirm={() => {
          if (deletingAnn) {
            deleteAnnouncement(deletingAnn.id);
            setDeletingAnn(null);
          }
        }}
        title="Xóa thông báo này?"
        message={
          deletingAnn
            ? `Bạn có chắc chắn muốn xóa thông báo "${deletingAnn.title}"? Hành động này không thể hoàn tác.`
            : ""
        }
        confirmText="Xóa thông báo"
        variant="danger"
      />
    </div>
  );
}

export default OperationsPage;
