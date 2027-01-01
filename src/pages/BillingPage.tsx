import { currentMonth } from '../utils/calendar';
import { summarizePaymentsForMonth } from '../utils/paymentSummary';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Droplets,
  FileCheck2,
  FileText,
  Filter,
  Gauge,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Wallet,
  Zap,
  AlertTriangle,
} from "lucide-react";
import {
  AnimatedNumber,
  EASE_UNSLOP,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
  TRANSITION_FAST,
} from "../components/motion/MotionPrimitives";
import { CtechLogo } from "../components/ui/CtechLogo";
import { RoomKeyTag } from "../components/ui/RoomKeyTag";
import {
  ConfettiBurst,
  SpotlightTile,
  StudentPageBanner,
} from "../components/student/StudentFx";
import { ThreeUIButton } from "../components/student/ThreeUIShowcaseKit";
import { StudentBillingInsights } from "../components/student/StudentBillingInsights";
import { exportToCsv } from "../utils/exportCsv";
import { QRCodeSVG } from "qrcode.react";
import { Invoice, InvoiceStatus, UtilityReading } from "../types";
import { useDorm } from "../context/DormContext";
import { PROJECT_INFO } from "../data/teamInfo";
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
  formatMonthLabel,
} from "../utils/format";

const PAGE_SIZE = 8;

const BANK_INFO = {
  bankName: "MB Bank (Ngân hàng TMCP Quân đội)",
  bankShort: "MB Bank",
  bankBin: "970422",
  accountNumber: "0386202660116",
  accountDisplay: "0386 2026 60116",
  accountHolder: "Ban Quản lý KTX - TT601-K16",
};

/**
 * Generates an EMVCo / VietQR-compatible payload string for QR rendering.
 */
function buildVietQrPayload(invoice: Invoice, roomCode: string): string {
  const transferContent = `KTX ${invoice.invoiceCode} ${roomCode}`
    .replace(/[^A-Za-z0-9 -]/g, "")
    .slice(0, 50);
  const amountStr = String(Math.max(0, Math.round(invoice.totalAmount)));

  const tlv = (id: string, value: string) =>
    `${id}${String(value.length).padStart(2, "0")}${value}`;

  const bankBeneficiary =
    tlv("00", BANK_INFO.bankBin) + tlv("01", BANK_INFO.accountNumber);
  const merchantAccount =
    tlv("00", "A000000727") +
    tlv("01", bankBeneficiary) +
    tlv("02", "QRIBFTTA");

  const additionalData = tlv("08", transferContent);

  const payloadWithoutCrc =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("38", merchantAccount) +
    tlv("53", "704") +
    tlv("54", amountStr) +
    tlv("58", "VN") +
    tlv("62", additionalData) +
    "6304";

  // CRC16-CCITT (0xFFFF)
  let crc = 0xffff;
  for (let i = 0; i < payloadWithoutCrc.length; i++) {
    crc ^= payloadWithoutCrc.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  const crcHex = crc.toString(16).toUpperCase().padStart(4, "0");
  return `${payloadWithoutCrc}${crcHex}`;
}

/**
 * Converts a non-negative VND integer into formal Vietnamese currency words for print receipts.
 */
function numberToVietnameseWords(num: number): string {
  const n = Math.round(Math.abs(num));
  if (n === 0) return "Không đồng";

  const digits = [
    "không",
    "một",
    "hai",
    "ba",
    "bốn",
    "năm",
    "sáu",
    "bảy",
    "tám",
    "chín",
  ];
  const units = ["", "nghìn", "triệu", "tỷ"];

  const readTriple = (val: number, isFirstGroup: boolean): string => {
    const hundreds = Math.floor(val / 100);
    const tens = Math.floor((val % 100) / 10);
    const ones = val % 10;
    const parts: string[] = [];

    if (hundreds > 0 || !isFirstGroup) {
      parts.push(`${digits[hundreds]} trăm`);
    }
    if (tens > 1) {
      parts.push(`${digits[tens]} mươi`);
      if (ones === 1) parts.push("mốt");
      else if (ones === 5) parts.push("lăm");
      else if (ones > 0) parts.push(digits[ones]);
    } else if (tens === 1) {
      parts.push("mười");
      if (ones === 5) parts.push("lăm");
      else if (ones > 0) parts.push(digits[ones]);
    } else if (ones > 0) {
      if (hundreds > 0 || !isFirstGroup) parts.push("lẻ");
      parts.push(digits[ones]);
    }
    return parts.join(" ");
  };

  const groups: number[] = [];
  let temp = n;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] > 0) {
      const isFirst = words.length === 0;
      const tripleText = readTriple(groups[i], isFirst);
      words.push(units[i] ? `${tripleText} ${units[i]}` : tripleText);
    }
  }

  const joined = words.join(" ").trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} đồng chẵn`;
}

function getInvoiceStatusMeta(status: InvoiceStatus) {
  switch (status) {
    case "paid":
      return { label: "Đã thanh toán", variant: "success" as const };
    case "unpaid":
      return { label: "Chờ thanh toán", variant: "warning" as const };
    case "overdue":
      return { label: "Quá hạn", variant: "danger" as const };
  }
}

export function BillingPage() {
  const {
    user, dbSource,
    theme,
    currentStudent,
    globalSearch,
    buildings,
    rooms,
    utilityReadings,
    invoices,
    getBuildingById,
    getRoomById,
    getStudentById,
    getRoomOccupants,
    saveUtilityReading,
    generateInvoiceFromReading,
    generateAllInvoicesForMonth,
    markInvoicePaid,
    addToast,
  } = useDorm();

  const isAdmin = user?.role === "admin";
  const demo = dbSource === "none";
  const [payConfettiKey, setPayConfettiKey] = useState<number>(0);

  const handleExportInvoicesCsv = (targetInvoices: Invoice[], label: string) => {
    exportToCsv(
      `KTX_HoaDon_${label}_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Mã hóa đơn",
        "Phòng",
        "Tòa nhà",
        "Tháng",
        "Tiền phòng (VNĐ)",
        "Điện (kWh)",
        "Tiền điện (VNĐ)",
        "Nước (m3)",
        "Tiền nước (VNĐ)",
        "Dịch vụ & Net (VNĐ)",
        "Tổng tiền (VNĐ)",
        "Hạn đóng",
        "Trạng thái",
        "Ngày thu",
      ],
      targetInvoices.map((inv) => {
        const rm = getRoomById(inv.roomId);
        const b = rm ? getBuildingById(rm.buildingId) : undefined;
        return [
          inv.invoiceCode,
          rm?.code ?? "",
          b?.name ?? "",
          formatMonthLabel(inv.month),
          inv.roomFee,
          inv.electricityUsage,
          inv.electricityFee,
          inv.waterUsage,
          inv.waterFee,
          inv.serviceFee,
          inv.totalAmount,
          formatDate(inv.dueDate),
          getInvoiceStatusMeta(inv.status).label,
          inv.paidAt ? formatDate(inv.paidAt) : "",
        ];
      }),
    );
    addToast({
      type: "success",
      title: "Đã xuất báo cáo Excel (.csv)",
      message: `Đã tải xuống ${targetInvoices.length} hóa đơn chuẩn UTF-8 tiếng Việt.`,
    });
  };

  // Admin Tabs
  const [activeTab, setActiveTab] = useState<"invoices" | "utilities">(
    "invoices",
  );

  // Invoice Filters
  const [invoiceMonth, setInvoiceMonth] = useState<string>("all");
  const [invoiceBuilding, setInvoiceBuilding] = useState<string>("all");
  const [invoiceStatus, setInvoiceStatus] = useState<string>("all");
  const [invoiceSearch, setInvoiceSearch] = useState<string>(
    globalSearch || "",
  );
  const [invoicePage, setInvoicePage] = useState<number>(1);

  // Student Filter
  const [studentStatusFilter, setStudentStatusFilter] = useState<string>("all");

  // Utility Readings Filters
  const [utilityMonth, setUtilityMonth] = useState<string>(currentMonth());
  const [utilityBuilding, setUtilityBuilding] = useState<string>("all");
  const [utilityBilledFilter, setUtilityBilledFilter] = useState<
    "all" | "unbilled" | "billed"
  >("all");
  const [utilityPage, setUtilityPage] = useState<number>(1);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  // Modals
  const [qrInvoiceId, setQrInvoiceId] = useState<string | null>(null);
  const [printInvoiceId, setPrintInvoiceId] = useState<string | null>(null);
  const [confirmPayInvoice, setConfirmPayInvoice] = useState<Invoice | null>(
    null,
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // New Utility Reading Modal State
  const [isUtilityModalOpen, setIsUtilityModalOpen] = useState<boolean>(false);
  const [readingForm, setReadingForm] = useState({
    roomId: "",
    month: currentMonth(),
    prevElectricity: 1200,
    currElectricity: 1320,
    electricityRate: 3500,
    prevWater: 80,
    currWater: 92,
    waterRate: 15000,
    serviceFee: 120000,
  });
  const [readingError, setReadingError] = useState<string | null>(null);

  // Sync global search from Header quick search
  useEffect(() => {
    if (globalSearch) {
      setInvoiceSearch(globalSearch);
      setInvoicePage(1);
    }
  }, [globalSearch]);

  // Available months sorted desc
  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth()]);
    invoices.forEach((inv) => set.add(inv.month));
    utilityReadings.forEach((r) => set.add(r.month));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [invoices, utilityReadings]);

  const latestMonth = availableMonths[0] || currentMonth();

  // Live invoice lookup so modals always reflect live paid status after clicking pay
  const qrInvoice = useMemo(
    () =>
      qrInvoiceId ? invoices.find((i) => i.id === qrInvoiceId) || null : null,
    [invoices, qrInvoiceId],
  );
  const printInvoice = useMemo(
    () =>
      printInvoiceId
        ? invoices.find((i) => i.id === printInvoiceId) || null
        : null,
    [invoices, printInvoiceId],
  );

  // Admin KPI metrics
  const kpiStats = useMemo(() => {
    const targetMonth = invoiceMonth === "all" ? currentMonth() : invoiceMonth;
    const { monthlyCollected, paidCount, missingPaidDateCount } =
      summarizePaymentsForMonth(invoices, targetMonth);

    const unpaidList = invoices.filter(
      (inv) => inv.status === "unpaid" || inv.status === "overdue",
    );
    const totalUnpaidAmount = unpaidList.reduce(
      (sum, inv) => sum + inv.totalAmount,
      0,
    );

    const overdueList = invoices.filter((inv) => inv.status === "overdue");
    const overdueAmount = overdueList.reduce(
      (sum, inv) => sum + inv.totalAmount,
      0,
    );

    const unbilledReadings = utilityReadings.filter(
      (r) => !r.billed && r.month === utilityMonth,
    );

    return {
      targetMonth,
      monthlyCollected,
      paidCount,
      missingPaidDateCount,
      totalUnpaidAmount,
      unpaidCount: unpaidList.length,
      overdueCount: overdueList.length,
      overdueAmount,
      unbilledCount: unbilledReadings.length,
    };
  }, [invoices, utilityReadings, invoiceMonth, latestMonth, utilityMonth]);

  // Filtered Admin Invoices
  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        if (invoiceMonth !== "all" && inv.month !== invoiceMonth) return false;
        if (invoiceStatus !== "all" && inv.status !== invoiceStatus)
          return false;
        const room = getRoomById(inv.roomId);
        if (invoiceBuilding !== "all" && room?.buildingId !== invoiceBuilding)
          return false;
        if (q) {
          const building = room ? getBuildingById(room.buildingId) : undefined;
          const student = inv.studentId
            ? getStudentById(inv.studentId)
            : undefined;
          const haystack = [
            inv.invoiceCode,
            room?.code || "",
            building?.code || "",
            building?.name || "",
            student?.fullName || "",
            student?.studentCode || "",
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Sort overdue -> unpaid -> paid, then newest month
        const statusOrder: Record<InvoiceStatus, number> = {
          overdue: 0,
          unpaid: 1,
          paid: 2,
        };
        if (a.month !== b.month) return b.month.localeCompare(a.month);
        if (statusOrder[a.status] !== statusOrder[b.status]) {
          return statusOrder[a.status] - statusOrder[b.status];
        }
        return a.invoiceCode.localeCompare(b.invoiceCode);
      });
  }, [
    invoices,
    invoiceMonth,
    invoiceStatus,
    invoiceBuilding,
    invoiceSearch,
    getRoomById,
    getBuildingById,
    getStudentById,
  ]);

  const invoiceTotalPages = Math.max(
    1,
    Math.ceil(filteredInvoices.length / PAGE_SIZE),
  );
  const safeInvoicePage = Math.min(invoicePage, invoiceTotalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (safeInvoicePage - 1) * PAGE_SIZE;
    return filteredInvoices.slice(start, start + PAGE_SIZE);
  }, [filteredInvoices, safeInvoicePage]);

  // Filtered Utility Readings
  const filteredReadings = useMemo(() => {
    return utilityReadings
      .filter((r) => {
        if (utilityMonth !== "all" && r.month !== utilityMonth) return false;
        const room = getRoomById(r.roomId);
        if (utilityBuilding !== "all" && room?.buildingId !== utilityBuilding)
          return false;
        if (utilityBilledFilter === "billed" && !r.billed) return false;
        if (utilityBilledFilter === "unbilled" && r.billed) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.billed !== b.billed) return a.billed ? 1 : -1;
        const roomA = getRoomById(a.roomId)?.code || "";
        const roomB = getRoomById(b.roomId)?.code || "";
        return roomA.localeCompare(roomB);
      });
  }, [
    utilityReadings,
    utilityMonth,
    utilityBuilding,
    utilityBilledFilter,
    getRoomById,
  ]);

  const unbilledCountForSelectedMonth = useMemo(
    () =>
      utilityReadings.filter((r) => !r.billed && r.month === utilityMonth)
        .length,
    [utilityReadings, utilityMonth],
  );

  const utilityTotalPages = Math.max(
    1,
    Math.ceil(filteredReadings.length / PAGE_SIZE),
  );
  const safeUtilityPage = Math.min(utilityPage, utilityTotalPages);
  const paginatedReadings = useMemo(() => {
    const start = (safeUtilityPage - 1) * PAGE_SIZE;
    return filteredReadings.slice(start, start + PAGE_SIZE);
  }, [filteredReadings, safeUtilityPage]);

  // Student Invoices
  const studentInvoices = useMemo(() => {
    if (!currentStudent) return [];
    return invoices
      .filter(
        (inv) =>
          (currentStudent.roomId && inv.roomId === currentStudent.roomId) ||
          inv.studentId === currentStudent.id,
      )
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [invoices, currentStudent]);

  const filteredStudentInvoices = useMemo(() => {
    if (studentStatusFilter === "all") return studentInvoices;
    return studentInvoices.filter((inv) => inv.status === studentStatusFilter);
  }, [studentInvoices, studentStatusFilter]);

  const studentSummary = useMemo(() => {
    const unpaid = studentInvoices.filter(
      (inv) => inv.status === "unpaid" || inv.status === "overdue",
    );
    const paid = studentInvoices.filter((inv) => inv.status === "paid");
    const unpaidAmount = unpaid.reduce((sum, i) => sum + i.totalAmount, 0);
    const paidAmount = paid.reduce((sum, i) => sum + i.totalAmount, 0);
    const firstUnpaid = unpaid[0] || null;
    return {
      unpaidCount: unpaid.length,
      unpaidAmount,
      paidCount: paid.length,
      paidAmount,
      firstUnpaid,
    };
  }, [studentInvoices]);

  const copyTimerRef = useRef<number | null>(null);
  const batchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (batchTimerRef.current !== null) window.clearTimeout(batchTimerRef.current);
    };
  }, []);

  // Helper: copy text with instant visual feedback
  const handleCopy = (key: string, text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  // Open Utility Reading Modal with smart prefill from room's latest reading
  const openNewUtilityModal = () => {
    const defaultRoom =
      rooms.find((r) => r.status !== "maintenance") || rooms[0];
    const roomId = defaultRoom?.id || "";
    const latestForRoom = utilityReadings
      .filter((r) => r.roomId === roomId)
      .sort((a, b) => b.month.localeCompare(a.month))[0];

    const prevE = latestForRoom ? latestForRoom.currElectricity : 1200;
    const prevW = latestForRoom ? latestForRoom.currWater : 80;

    setReadingForm({
      roomId,
      month: utilityMonth === "all" ? currentMonth() : utilityMonth,
      prevElectricity: prevE,
      currElectricity: prevE + 110,
      electricityRate: latestForRoom?.electricityRate || 3500,
      prevWater: prevW,
      currWater: prevW + 10,
      waterRate: latestForRoom?.waterRate || 15000,
      serviceFee: latestForRoom?.serviceFee || 120000,
    });
    setReadingError(null);
    setIsUtilityModalOpen(true);
  };

  const handleReadingRoomChange = (newRoomId: string) => {
    const latestForRoom = utilityReadings
      .filter((r) => r.roomId === newRoomId)
      .sort((a, b) => b.month.localeCompare(a.month))[0];

    const prevE = latestForRoom ? latestForRoom.currElectricity : 1150;
    const prevW = latestForRoom ? latestForRoom.currWater : 75;

    setReadingForm((prev) => ({
      ...prev,
      roomId: newRoomId,
      prevElectricity: prevE,
      currElectricity: prevE + 95,
      prevWater: prevW,
      currWater: prevW + 9,
      electricityRate: latestForRoom?.electricityRate || prev.electricityRate,
      waterRate: latestForRoom?.waterRate || prev.waterRate,
      serviceFee: latestForRoom?.serviceFee || prev.serviceFee,
    }));
    setReadingError(null);
  };

  // Live utility preview computation
  const readingPreview = useMemo(() => {
    const room = getRoomById(readingForm.roomId);
    const elecUsage = Math.max(
      0,
      readingForm.currElectricity - readingForm.prevElectricity,
    );
    const waterUsage = Math.max(
      0,
      readingForm.currWater - readingForm.prevWater,
    );
    const elecCost = elecUsage * readingForm.electricityRate;
    const waterCost = waterUsage * readingForm.waterRate;
    const roomRent = room?.pricePerMonth || 0;
    const total = roomRent + elecCost + waterCost + readingForm.serviceFee;
    return {
      room,
      elecUsage,
      waterUsage,
      elecCost,
      waterCost,
      roomRent,
      total,
    };
  }, [readingForm, getRoomById]);

  const handleSaveUtilityReading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!readingForm.roomId) {
      setReadingError("Vui lòng chọn phòng cần ghi chỉ số.");
      return;
    }
    if (!readingForm.month) {
      setReadingError("Vui lòng chọn kỳ ghi chỉ số.");
      return;
    }
    const prevE = Number(readingForm.prevElectricity);
    const currE = Number(readingForm.currElectricity);
    const elecRate = Number(readingForm.electricityRate);
    const prevW = Number(readingForm.prevWater);
    const currW = Number(readingForm.currWater);
    const watRate = Number(readingForm.waterRate);
    const svcFee = Number(readingForm.serviceFee);
    if (
      ![prevE, currE, elecRate, prevW, currW, watRate, svcFee].every(
        (n) => Number.isFinite(n) && n >= 0,
      )
    ) {
      setReadingError("Chỉ số, đơn giá và phí dịch vụ phải là số hợp lệ không âm.");
      return;
    }
    if (currE < prevE) {
      setReadingError("Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ.");
      return;
    }
    if (currW < prevW) {
      setReadingError("Chỉ số nước mới không được nhỏ hơn chỉ số nước cũ.");
      return;
    }
    saveUtilityReading({
      roomId: readingForm.roomId,
      month: readingForm.month,
      prevElectricity: prevE,
      currElectricity: currE,
      electricityRate: elecRate,
      prevWater: prevW,
      currWater: currW,
      waterRate: watRate,
      serviceFee: svcFee,
    });
    setUtilityMonth(readingForm.month);
    setIsUtilityModalOpen(false);
    setReadingError(null);
  };

  const handleBatchGenerate = () => {
    const targetMonth = utilityMonth === "all" ? latestMonth : utilityMonth;
    const count = generateAllInvoicesForMonth(targetMonth);
    if (count > 0) {
      setBatchMessage(
        `Đã lập thành công ${count} hóa đơn mới cho ${formatMonthLabel(targetMonth)}.`,
      );
      if (batchTimerRef.current !== null) window.clearTimeout(batchTimerRef.current);
      batchTimerRef.current = window.setTimeout(() => setBatchMessage(null), 5000);
    }
  };

  const getReadingTotals = (r: UtilityReading) => {
    const room = getRoomById(r.roomId);
    const elecUsage = Math.max(0, r.currElectricity - r.prevElectricity);
    const waterUsage = Math.max(0, r.currWater - r.prevWater);
    const elecCost = elecUsage * r.electricityRate;
    const waterCost = waterUsage * r.waterRate;
    const utilityAndService = elecCost + waterCost + r.serviceFee;
    const roomRent = room?.pricePerMonth || 0;
    const grandTotal = roomRent + utilityAndService;
    return {
      room,
      elecUsage,
      waterUsage,
      elecCost,
      waterCost,
      utilityAndService,
      roomRent,
      grandTotal,
    };
  };

  const getRepresentativeStudent = (invoice: Invoice) => {
    if (invoice.studentId) {
      const s = getStudentById(invoice.studentId);
      if (s) return s;
    }
    const occupants = getRoomOccupants(invoice.roomId);
    return occupants[0] || null;
  };

  // Shared Modals Renderer
  const renderSharedModals = () => {
    const qrRoom = qrInvoice ? getRoomById(qrInvoice.roomId) : undefined;
    const qrBuilding = qrRoom ? getBuildingById(qrRoom.buildingId) : undefined;
    const qrTransferContent = qrInvoice
      ? `KTX ${qrInvoice.invoiceCode} ${qrRoom?.code || ""}`.trim()
      : "";
    const qrPayload = qrInvoice
      ? demo ? "DEMO " + qrInvoice.invoiceCode : buildVietQrPayload(qrInvoice, qrRoom?.code || "KTX")
      : "";

    const printRoom = printInvoice
      ? getRoomById(printInvoice.roomId)
      : undefined;
    const printBuilding = printRoom
      ? getBuildingById(printRoom.buildingId)
      : undefined;
    const printRep = printInvoice
      ? getRepresentativeStudent(printInvoice)
      : null;
    const printOccupants = printInvoice
      ? getRoomOccupants(printInvoice.roomId)
      : [];
    const printReading = printInvoice
      ? utilityReadings.find(
          (r) =>
            r.roomId === printInvoice.roomId && r.month === printInvoice.month,
        )
      : undefined;
    const printElecRate =
      printReading?.electricityRate ||
      (printInvoice && printInvoice.electricityUsage > 0
        ? Math.round(
            printInvoice.electricityFee / printInvoice.electricityUsage,
          )
        : 3500);
    const printWaterRate =
      printReading?.waterRate ||
      (printInvoice && printInvoice.waterUsage > 0
        ? Math.round(printInvoice.waterFee / printInvoice.waterUsage)
        : 15000);
    const printQrPayload = printInvoice
      ? demo ? "DEMO " + printInvoice.invoiceCode : buildVietQrPayload(printInvoice, printRoom?.code || "KTX")
      : "";

    return (
      <>
        {/* QR PAYMENT MODAL */}
        <Modal
          isOpen={Boolean(qrInvoice)}
          onClose={() => setQrInvoiceId(null)}
          title="VietQR · Thanh toán cả phòng"
          subtitle={
            qrInvoice
              ? `${qrInvoice.invoiceCode} · Phòng ${qrRoom?.code || "---"} · ${formatMonthLabel(qrInvoice.month)}`
              : undefined
          }
          size="lg"
          footer={
            qrInvoice && (
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <Button variant="outline" onClick={() => setQrInvoiceId(null)}>
                  Đóng
                </Button>
                {isAdmin && qrInvoice.status !== "paid" && (
                  <Button
                    variant="success"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={() => {
                      markInvoicePaid(qrInvoice.id, "Chuyển khoản QR");
                      setPayConfettiKey((k) => k + 1);
                    }}
                  >
                    Đã đối soát và nhận đủ tiền
                  </Button>
                )}
              </div>
            )
          }
        >
          {qrInvoice && (
            <div className="space-y-5">
              {!isAdmin && qrInvoice.status !== 'paid' && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-950">
                  Số tiền cả phòng {formatCurrency(qrInvoice.totalAmount)}. {demo ? 'Mô phỏng, không chuyển tiền.' : 'Sau khi chuyển khoản, vui lòng chờ Ban quản lý đối soát.'}
                </p>
              )}
              {qrInvoice.status === "paid" && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="text-sm">
                    <p className="font-medium">
                      Hóa đơn này đã được thanh toán
                    </p>
                    <p className="text-xs opacity-90">
                      Phương thức:{" "}
                      {qrInvoice.paymentMethod || "Chuyển khoản QR"}
                      {qrInvoice.paidAt
                        ? ` · Ngày thu: ${formatDate(qrInvoice.paidAt)}`
                        : ""}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                {/* Left QR Column */}
                <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-[#111827]/[0.08] bg-[#f5f7fa] p-5 text-center dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14]">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                    <QrCode className="h-3.5 w-3.5" />
                    VietQR · Napas 247
                  </div>

                  {/* Crisp white background required for QR scanning in dark mode */}
                  <div className="relative overflow-hidden rounded-2xl border-2 border-indigo-200 bg-white p-3.5 shadow-md">
                    <QRCodeSVG
                      value={qrPayload}
                      size={196}
                      level="M"
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                    />
                    {qrInvoice.status !== "paid" && (
                      <motion.div
                        aria-hidden="true"
                        animate={{ y: [0, 192, 0] }}
                        transition={{
                          duration: 2.3,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                        className="pointer-events-none absolute inset-x-2 top-3.5 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-emerald-500 to-transparent shadow-[0_0_12px_2px_rgba(16,185,129,0.8)]"
                      />
                    )}
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {demo ? "Mã mẫu · Không chuyển tiền" : "Mở ứng dụng ngân hàng để quét mã"}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {qrBuilding?.name} · Phòng {qrRoom?.code}
                  </p>
                </div>

                {/* Right Bank Details Column */}
                <div className="md:col-span-7 flex flex-col justify-between space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                    <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-700">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Thông tin chuyển khoản
                      </span>
                      <Badge
                        variant={getInvoiceStatusMeta(qrInvoice.status).variant}
                        dot
                      >
                        {getInvoiceStatusMeta(qrInvoice.status).label}
                      </Badge>
                    </div>

                    <dl className="space-y-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">
                          Ngân hàng
                        </dt>
                        <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
                          {BANK_INFO.bankName}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">
                          Số tài khoản
                        </dt>
                        <dd className="flex items-center gap-2">
                          <span className="font-mono font-medium text-slate-900 dark:text-white">
                            {demo ? "Mô phỏng" : BANK_INFO.accountDisplay}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("acc", demo ? "DEMO" : BANK_INFO.accountNumber)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-blue-400"
                            title="Sao chép số tài khoản"
                          >
                            {copiedKey === "acc" ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  Đã chép
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Chép</span>
                              </>
                            )}
                          </button>
                        </dd>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">
                          Chủ tài khoản
                        </dt>
                        <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
                          {BANK_INFO.accountHolder}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                        <dt className="text-slate-500 dark:text-slate-400">
                          Số tiền cần đóng
                        </dt>
                        <dd className="flex items-center gap-2">
                          <span className="text-lg font-medium text-blue-700 dark:text-blue-400">
                            {formatCurrency(qrInvoice.totalAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("amt", String(qrInvoice.totalAmount))
                            }
                            className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300"
                            title="Sao chép số tiền"
                          >
                            {copiedKey === "amt" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </dd>
                      </div>

                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-800/60 dark:bg-indigo-950/40">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-medium text-blue-700 dark:text-indigo-300">
                              Nội dung chuyển khoản (bắt buộc)
                            </p>
                            <p className="mt-0.5 font-mono text-sm font-medium text-slate-900 dark:text-white">
                              {qrTransferContent}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("content", qrTransferContent)
                            }
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-blue-800"
                          >
                            {copiedKey === "content" ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Đã sao chép
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Sao chép
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </dl>
                  </div>

                  {/* Quick item breakdown */}
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <div className="rounded-xl bg-slate-100/80 px-3 py-2 dark:bg-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">
                        Tiền phòng:
                      </span>{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCurrency(qrInvoice.roomFee)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-slate-100/80 px-3 py-2 dark:bg-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">
                        Điện ({qrInvoice.electricityUsage} kWh):
                      </span>{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCurrency(qrInvoice.electricityFee)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-slate-100/80 px-3 py-2 dark:bg-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">
                        Nước ({qrInvoice.waterUsage} m³):
                      </span>{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCurrency(qrInvoice.waterFee)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-slate-100/80 px-3 py-2 dark:bg-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">
                        Dịch vụ / Net:
                      </span>{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCurrency(qrInvoice.serviceFee)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* PRINT-READY INVOICE MODAL */}
        <Modal
          isOpen={Boolean(printInvoice)}
          onClose={() => setPrintInvoiceId(null)}
          title="Xem trước & In hóa đơn điện tử"
          subtitle={
            printInvoice
              ? `Mẫu phiếu thu chuẩn Ban Quản lý Ký túc xá · ${printInvoice.invoiceCode}`
              : undefined
          }
          size="xl"
          footer={
            printInvoice && (
              <div className="no-print flex w-full flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mẹo: Chọn khổ giấy A4/A5 và bật "Background graphics" khi in
                  hoặc lưu PDF.
                </p>
                <div className="flex items-center gap-2.5">
                  <Button
                    variant="outline"
                    onClick={() => setPrintInvoiceId(null)}
                  >
                    Đóng
                  </Button>
                  {printInvoice.status !== "paid" && (
                    <Button
                      variant="secondary"
                      icon={<QrCode className="h-4 w-4" />}
                      onClick={() => {
                        const id = printInvoice.id;
                        setPrintInvoiceId(null);
                        setQrInvoiceId(id);
                      }}
                    >
                      Thanh toán QR
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    icon={<Printer className="h-4 w-4" />}
                    onClick={() => window.print()}
                  >
                    In hóa đơn
                  </Button>
                </div>
              </div>
            )
          }
        >
          {printInvoice && (
            <div className="print-invoice-area rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-8 print:border-0 print:p-0 print:shadow-none">
              {/* Official Receipt Header */}
              <div className="flex flex-col justify-between gap-4 border-b-2 border-blue-700 pb-5 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <CtechLogo size="lg" />
                    <div>
                      <h2 className="text-base font-semibold tracking-tight text-indigo-900 sm:text-lg">
                        {PROJECT_INFO.systemName} — Ban Quản lý Ký túc xá
                      </h2>
                      <p className="text-xs font-medium text-emerald-700">
                        {PROJECT_INFO.schoolName} ({PROJECT_INFO.schoolShortName})
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">
                        Đề tài {PROJECT_INFO.groupName} -{" "}
                        {PROJECT_INFO.className} · {PROJECT_INFO.academicYear}
                      </p>
                    </div>
                  </div>
                  <p className="pt-1 text-xs text-slate-500">
                    Địa chỉ: Khu Ký túc xá Sinh viên · Hotline BQL: 024 3868
                    6016 · Email: bql.ktx@tt601-k16.edu.vn
                  </p>
                </div>

                <div className="sm:text-right">
                  <div className="inline-block rounded-lg bg-indigo-50 px-3 py-1 text-xs font-medium text-blue-800 border border-indigo-200">
                    Hóa đơn thu phí nội trú
                  </div>
                  <p className="mt-2 font-mono text-base font-medium text-slate-900">
                    Số: {printInvoice.invoiceCode}
                  </p>
                  <p className="text-xs text-slate-600">
                    Kỳ thanh toán:{" "}
                    <strong>{formatMonthLabel(printInvoice.month)}</strong>
                  </p>
                </div>
              </div>

              {/* Room & Resident Info */}
              <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-200/80 sm:grid-cols-2 text-sm">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-blue-800">
                    Thông tin phòng ở
                  </p>
                  <p>
                    <span className="text-slate-500">Phòng:</span>{" "}
                    <strong className="text-slate-900">
                      {printRoom?.code || "---"}
                    </strong>{" "}
                    <span className="text-slate-500">
                      ({printBuilding?.name || "---"})
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-500">Vị trí / Loại phòng:</span>{" "}
                    <strong>
                      Tầng {printRoom?.floor ?? "-"} · Phòng{" "}
                      {printRoom?.type ?? "-"} giường
                    </strong>
                  </p>
                  <p>
                    <span className="text-slate-500">Số sinh viên hiện tại:</span>{" "}
                    <strong>
                      {printOccupants.length}/{printRoom?.capacity ?? "-"} sinh
                      viên
                    </strong>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-blue-800">
                    Đại diện sinh viên & Trạng thái
                  </p>
                  <p>
                    <span className="text-slate-500">Sinh viên đại diện:</span>{" "}
                    <strong className="text-slate-900">
                      {printRep
                        ? `${printRep.fullName} (${printRep.studentCode})`
                        : "Tập thể phòng " + (printRoom?.code || "")}
                    </strong>
                  </p>
                  <p>
                    <span className="text-slate-500">Hạn thanh toán:</span>{" "}
                    <strong>{formatDate(printInvoice.dueDate)}</strong>
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-slate-500">Trạng thái:</span>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border",
                        printInvoice.status === "paid"
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : printInvoice.status === "overdue"
                            ? "border-rose-300 bg-rose-50 text-rose-700"
                            : "border-amber-300 bg-amber-50 text-amber-700",
                      )}
                    >
                      {getInvoiceStatusMeta(
                        printInvoice.status,
                      ).label.toUpperCase()}
                    </span>
                    {printInvoice.paidAt && (
                      <span className="text-xs text-slate-500">
                        ({formatDate(printInvoice.paidAt)} ·{" "}
                        {printInvoice.paymentMethod || "Chuyển khoản QR"})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-y border-slate-300 bg-slate-100 text-left text-xs font-medium text-slate-700">
                      <th className="py-2.5 px-3 w-12 text-center">STT</th>
                      <th className="py-2.5 px-3">Nội dung khoản thu</th>
                      <th className="py-2.5 px-3 text-right">
                        Số lượng / Chỉ số
                      </th>
                      <th className="py-2.5 px-3 text-right">Đơn giá</th>
                      <th className="py-2.5 px-3 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-3 px-3 text-center text-slate-500">
                        1
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          Tiền thuê phòng ở ký túc xá
                        </p>
                        <p className="text-xs text-slate-500">
                          Phòng {printRoom?.code} ({printRoom?.type} người) ·{" "}
                          {formatMonthLabel(printInvoice.month)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">1 tháng</td>
                      <td className="py-3 px-3 text-right">
                        {formatCurrency(printInvoice.roomFee)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {formatCurrency(printInvoice.roomFee)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3 text-center text-slate-500">
                        2
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          Tiền điện sinh hoạt
                        </p>
                        <p className="text-xs text-slate-500">
                          {printReading
                            ? `Chỉ số: ${printReading.prevElectricity} → ${printReading.currElectricity} kWh`
                            : "Tính theo công tơ phòng"}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {printInvoice.electricityUsage} kWh
                      </td>
                      <td className="py-3 px-3 text-right">
                        {formatCurrency(printElecRate)}/kWh
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {formatCurrency(printInvoice.electricityFee)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3 text-center text-slate-500">
                        3
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          Tiền nước sinh hoạt
                        </p>
                        <p className="text-xs text-slate-500">
                          {printReading
                            ? `Chỉ số: ${printReading.prevWater} → ${printReading.currWater} m³`
                            : "Tính theo đồng hồ nước phòng"}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {printInvoice.waterUsage} m³
                      </td>
                      <td className="py-3 px-3 text-right">
                        {formatCurrency(printWaterRate)}/m³
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {formatCurrency(printInvoice.waterFee)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3 text-center text-slate-500">
                        4
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          Phí dịch vụ, vệ sinh & Internet Wifi
                        </p>
                        <p className="text-xs text-slate-500">
                          Hạ tầng mạng tốc độ cao & vệ sinh chung
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">1 gói/tháng</td>
                      <td className="py-3 px-3 text-right">
                        {formatCurrency(printInvoice.serviceFee)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {formatCurrency(printInvoice.serviceFee)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Total + Mini QR */}
              <div className="mt-5 flex flex-col justify-between gap-4 border-t-2 border-slate-200 pt-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-lg border border-slate-200 bg-white p-1.5 shrink-0">
                    <QRCodeSVG
                      value={printQrPayload}
                      size={78}
                      level="M"
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                    />
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p className="font-medium text-slate-800">
                      Thanh toán chuyển khoản nhanh VietQR
                    </p>
                    <p>
                      {BANK_INFO.bankShort} · STK:{" "}
                      <strong>{demo ? "Mô phỏng" : BANK_INFO.accountDisplay}</strong>
                    </p>
                    <p>
                      Nội dung:{" "}
                      <strong className="font-mono text-blue-800">
                        KTX {printInvoice.invoiceCode} {printRoom?.code || ""}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-indigo-50/80 px-5 py-3.5 text-right border border-indigo-200">
                  <p className="text-xs font-semibold text-blue-800">
                    Tổng cộng tiền thanh toán
                  </p>
                  <p className="mt-0.5 text-2xl font-medium text-indigo-900">
                    {formatCurrency(printInvoice.totalAmount)}
                  </p>
                  <p className="mt-1 text-xs italic text-slate-600">
                    Bằng chữ:{" "}
                    {numberToVietnameseWords(printInvoice.totalAmount)}
                  </p>
                </div>
              </div>

              {/* Signatures */}
              <div className="mt-8 grid grid-cols-2 gap-6 pt-2 text-center text-sm">
                <div>
                  <p className="font-medium uppercase text-slate-800">
                    Sinh viên / Người nộp tiền
                  </p>
                  <p className="text-xs italic text-slate-500">
                    (Ký, ghi rõ họ tên)
                  </p>
                  <div className="h-16" />
                  <p className="font-semibold text-slate-700">
                    {printRep?.fullName ||
                      "...................................."}
                  </p>
                </div>
                <div>
                  <p className="font-medium uppercase text-slate-800">
                    Kế toán / Ban Quản lý KTX
                  </p>
                  <p className="text-xs italic text-slate-500">
                    (Ký, ghi rõ họ tên & đóng dấu)
                  </p>
                  <div className="flex h-16 items-center justify-center">
                    {printInvoice.status === "paid" && (
                      <span className="inline-block -rotate-6 rounded-lg border-2 border-emerald-600 px-3 py-1 text-xs font-medium text-emerald-700 opacity-85">
                        ĐÃ THU ĐỦ TIỀN
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-700">
                    Ban Quản lý KTX · {PROJECT_INFO.className}
                  </p>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* CASH PAYMENT CONFIRMATION (Admin) */}
        <ConfirmDialog
          isOpen={Boolean(confirmPayInvoice)}
          onClose={() => setConfirmPayInvoice(null)}
          onConfirm={() => {
            if (confirmPayInvoice) {
              markInvoicePaid(confirmPayInvoice.id, "Tiền mặt");
              setConfirmPayInvoice(null);
            }
          }}
          title="Xác nhận thu tiền hóa đơn"
          message={
            confirmPayInvoice
              ? `Xác nhận đã thu đủ ${formatCurrency(confirmPayInvoice.totalAmount)} (tiền mặt tại văn phòng BQL) cho hóa đơn ${confirmPayInvoice.invoiceCode} — Phòng ${getRoomById(confirmPayInvoice.roomId)?.code || "---"}?`
              : ""
          }
          confirmText="Xác nhận đã thu"
          variant="primary"
        />

        <ConfettiBurst
          burstKey={payConfettiKey}
          label="Thanh toán VietQR thành công!"
        />
      </>
    );
  };

  // =========================================================================
  // STUDENT VIEW
  // =========================================================================
  if (!isAdmin) {
    const studentRoom = currentStudent?.roomId
      ? getRoomById(currentStudent.roomId)
      : undefined;
    const studentBuilding = studentRoom
      ? getBuildingById(studentRoom.buildingId)
      : undefined;

    return (
      <div className="space-y-6">
        {/* Living Emerald Aurora Header */}
        <StudentPageBanner
          theme="emerald"
          badge="VietQR · Ban quản lý xác nhận thu"
          title="Hóa đơn & thanh toán KTX"
          subtitle="Tra cứu chi tiết tiền phòng, điện nước hàng tháng, mức chia theo đầu người và thanh toán nhanh qua mã VietQR"
          stats={[
            { label: "Phòng", value: studentRoom ? `${studentRoom.code} (${studentBuilding?.code ?? ""})` : "—" },
            { label: "Công nợ", value: formatCurrency(studentSummary.unpaidAmount) },
            { label: "Đã thanh toán", value: `${studentSummary.paidCount} kỳ` },
          ]}
          rightSlot={
            <div className="flex flex-wrap items-center gap-2.5">
              {studentRoom && (
                <ThreeUIButton
                  variant="aster"
                  icon={<Download className="h-4 w-4 text-emerald-200" strokeWidth={1.7} />}
                  onClick={() =>
                    handleExportInvoicesCsv(
                      studentInvoices,
                      studentRoom.code || "SinhVien",
                    )
                  }
                >
                  Xuất Excel
                </ThreeUIButton>
              )}
              {studentSummary.firstUnpaid && (
                <ThreeUIButton
                  variant="meridian"
                  icon={<QrCode className="h-4 w-4" />}
                  onClick={() => setQrInvoiceId(studentSummary.firstUnpaid!.id)}
                >
                  Thanh toán VietQR
                </ThreeUIButton>
              )}
            </div>
          }
        />

        {/* Animated Unpaid Balance Banner */}
        {studentSummary.unpaidAmount > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, delay: 0.05, ease: EASE_UNSLOP }}
          >
            <Card className="relative overflow-hidden border-[#d97706]/35 dark:border-[#eab308]/30">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#d97706] via-[#dc2626] to-transparent"
              />
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3">
                  <motion.div
                    initial={{ scale: 0.85 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 18 }}
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#d97706]/10 text-[#d97706] dark:bg-[#eab308]/15 dark:text-[#eab308]"
                  >
                    <Wallet className="h-5 w-5" strokeWidth={1.5} />
                    <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#dc2626] opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
                    </span>
                  </motion.div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                        Bạn có {studentSummary.unpaidCount} hóa đơn cần thanh
                        toán
                      </h2>
                      <Badge variant="warning" dot>
                        Chưa hoàn tất
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
                      Tổng công nợ hiện tại:{" "}
                      <span className="font-mono text-base font-medium tabular-nums text-[#dc2626] dark:text-[#e5484d]">
                        <AnimatedNumber
                          value={studentSummary.unpaidAmount}
                          formatter={formatCurrency}
                        />
                      </span>
                      {studentSummary.firstUnpaid && (
                        <span className="ml-2 text-xs text-[#6b7487] dark:text-[#7a8296]">
                          Hạn gần nhất:{" "}
                          {formatDate(studentSummary.firstUnpaid.dueDate)}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {studentSummary.firstUnpaid && (
                  <motion.div
                    whileHover={{ y: -1.5, scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    transition={TRANSITION_FAST}
                  >
                    <Button
                      variant="primary"
                      size="lg"
                      icon={<QrCode className="h-4 w-4" />}
                      onClick={() =>
                        setQrInvoiceId(studentSummary.firstUnpaid!.id)
                      }
                    >
                      Thanh toán bằng mã QR
                    </Button>
                  </motion.div>
                )}
              </div>
            </Card>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: EASE_UNSLOP }}
          >
            <Card className="relative overflow-hidden border-[#16a34a]/30 dark:border-[#4cc38a]/25">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#16a34a] via-[#4cc38a] to-transparent"
              />
              <div className="flex items-center gap-3">
                <motion.div
                  initial={{ scale: 0.7, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#16a34a]/10 text-[#16a34a] dark:bg-[#4cc38a]/15 dark:text-[#4cc38a]"
                >
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
                </motion.div>
                <div>
                  <h2 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                    Không có công nợ tồn đọng
                  </h2>
                  <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
                    Tất cả hóa đơn tiền phòng và điện nước của bạn đã được thanh
                    toán đầy đủ.
                  </p>
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {/* Kinetic Student Mini KPI Cards (Spotlight) */}
        <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StaggerItem>
            <SpotlightTile
              className="p-5"
              spotlightColor="rgba(217, 119, 6, 0.14)"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Công nợ hiện tại
                  </p>
                  <p className="mt-1.5 text-xl font-medium tabular-nums text-amber-600 dark:text-amber-400">
                    <AnimatedNumber
                      value={studentSummary.unpaidAmount}
                      formatter={formatCurrency}
                    />
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {studentSummary.unpaidCount} hóa đơn chờ đóng
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                  <Clock className="h-5 w-5" strokeWidth={1.5} />
                </div>
              </div>
            </SpotlightTile>
          </StaggerItem>

          <StaggerItem>
            <SpotlightTile
              className="p-5"
              spotlightColor="rgba(16, 185, 129, 0.14)"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tổng đã thanh toán
                  </p>
                  <p className="mt-1.5 text-xl font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                    <AnimatedNumber
                      value={studentSummary.paidAmount}
                      formatter={formatCurrency}
                    />
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {studentSummary.paidCount} hóa đơn đã hoàn tất
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" strokeWidth={1.5} />
                </div>
              </div>
            </SpotlightTile>
          </StaggerItem>

          <StaggerItem>
            <SpotlightTile
              className="p-5"
              spotlightColor="rgba(37, 99, 235, 0.14)"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Giá thuê phòng hàng tháng
                  </p>
                  <p className="mt-1.5 text-xl font-medium tabular-nums text-blue-700 dark:text-blue-400">
                    {studentRoom ? (
                      <AnimatedNumber
                        value={studentRoom.pricePerMonth}
                        formatter={formatCurrency}
                      />
                    ) : (
                      "Chưa xếp phòng"
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {studentRoom
                      ? `Loại ${studentRoom.type} giường · Tầng ${studentRoom.floor}`
                      : "Liên hệ Ban quản lý"}
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-blue-700 dark:bg-indigo-950/50 dark:text-blue-400">
                  <Receipt className="h-5 w-5" strokeWidth={1.5} />
                </div>
              </div>
            </SpotlightTile>
          </StaggerItem>
        </StaggerGroup>

        {/* Student Cost Donut & Utility Comparison Insights */}
        {studentInvoices.length > 0 && (
          <StudentBillingInsights
            studentInvoices={studentInvoices}
            occupantsCount={
              studentRoom ? studentRoom.occupiedCount ?? getRoomOccupants(studentRoom.id).length : 1
            }
            isDark={theme === "dark"}
            onPayInvoice={(id) => setQrInvoiceId(id)}
          />
        )}

        {/* Student Bills List */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12, ease: EASE_UNSLOP }}
        >
          <Card padding="none">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/80">
              <div>
                <h3 className="text-base font-medium text-slate-900 dark:text-white">
                  Danh sách hóa đơn hàng tháng
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chi tiết tỷ trọng tiền phòng, điện nước, dịch vụ và biên lai
                  điện tử
                </p>
              </div>
              <SlidingTabs
                layoutId="student-billing-filter"
                activeTab={studentStatusFilter}
                onChange={setStudentStatusFilter}
                tabs={[
                  { id: "all", label: `Tất cả (${studentInvoices.length})` },
                  { id: "unpaid", label: "Chờ đóng" },
                  { id: "overdue", label: "Quá hạn" },
                  { id: "paid", label: "Đã thu" },
                ]}
              />
            </div>

            {filteredStudentInvoices.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Receipt className="h-7 w-7" />}
                  title="Chưa có hóa đơn nào phù hợp"
                  description="Không tìm thấy hóa đơn phòng ở theo bộ lọc hiện tại."
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
                <AnimatePresence mode="popLayout">
                  {filteredStudentInvoices.map((inv, idx) => {
                    const room = getRoomById(inv.roomId);
                    const statusMeta = getInvoiceStatusMeta(inv.status);
                    const total = Math.max(1, inv.totalAmount);
                    const roomShare = Math.round((inv.roomFee / total) * 100);
                    const elecShare = Math.round(
                      (inv.electricityFee / total) * 100,
                    );
                    const waterShare = Math.round((inv.waterFee / total) * 100);
                    const serviceShare = Math.max(
                      0,
                      100 - roomShare - elecShare - waterShare,
                    );

                    return (
                      <motion.div
                        key={inv.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{
                          duration: 0.3,
                          delay: idx * 0.04,
                          ease: EASE_UNSLOP,
                        }}
                        whileHover={{ x: 4 }}
                        className="flex flex-col gap-4 p-5 transition-colors hover:bg-slate-50/80 lg:flex-row lg:items-center lg:justify-between dark:hover:bg-slate-800/40"
                      >
                        <div className="space-y-2.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-sm font-medium text-blue-700 dark:text-blue-400">
                              {inv.invoiceCode}
                            </span>
                            {room && (
                              <RoomKeyTag
                                code={room.code}
                                tone={
                                  inv.status === "paid"
                                    ? "available"
                                    : inv.status === "unpaid"
                                      ? "warning"
                                      : "danger"
                                }
                              />
                            )}
                            <Badge variant="indigo">
                              {formatMonthLabel(inv.month)}
                            </Badge>
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.label}
                            </Badge>
                            {inv.paidAt && (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                Đã thu {formatDate(inv.paidAt)} (
                                {inv.paymentMethod || "Chuyển khoản QR"})
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full bg-[#1d4ed8]" />
                              Tiền phòng:{" "}
                              <strong className="tabular-nums">
                                {formatCurrency(inv.roomFee)}
                              </strong>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Zap className="h-3.5 w-3.5 text-amber-500" />
                              Điện ({inv.electricityUsage} kWh):{" "}
                              <strong className="tabular-nums">
                                {formatCurrency(inv.electricityFee)}
                              </strong>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Droplets className="h-3.5 w-3.5 text-sky-500" />
                              Nước ({inv.waterUsage} m³):{" "}
                              <strong className="tabular-nums">
                                {formatCurrency(inv.waterFee)}
                              </strong>
                            </span>
                            <span>
                              Dịch vụ:{" "}
                              <strong className="tabular-nums">
                                {formatCurrency(inv.serviceFee)}
                              </strong>
                            </span>
                          </div>

                          {/* Proportional Cost Breakdown Bar */}
                          <div className="flex h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration: 0.5,
                                delay: 0.1 + idx * 0.05,
                                ease: EASE_UNSLOP,
                              }}
                              style={{
                                width: `${roomShare}%`,
                                transformOrigin: "0% 50%",
                              }}
                              className="bg-[#1d4ed8] dark:bg-[#4f7cff]"
                              title={`Tiền phòng: ${roomShare}%`}
                            />
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration: 0.5,
                                delay: 0.16 + idx * 0.05,
                                ease: EASE_UNSLOP,
                              }}
                              style={{
                                width: `${elecShare}%`,
                                transformOrigin: "0% 50%",
                              }}
                              className="bg-amber-500"
                              title={`Tiền điện: ${elecShare}%`}
                            />
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration: 0.5,
                                delay: 0.22 + idx * 0.05,
                                ease: EASE_UNSLOP,
                              }}
                              style={{
                                width: `${waterShare}%`,
                                transformOrigin: "0% 50%",
                              }}
                              className="bg-sky-500"
                              title={`Tiền nước: ${waterShare}%`}
                            />
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration: 0.5,
                                delay: 0.28 + idx * 0.05,
                                ease: EASE_UNSLOP,
                              }}
                              style={{
                                width: `${serviceShare}%`,
                                transformOrigin: "0% 50%",
                              }}
                              className="bg-slate-400 dark:bg-slate-600"
                              title={`Dịch vụ & Net: ${serviceShare}%`}
                            />
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Hạn thanh toán:{" "}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {formatDate(inv.dueDate)}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
                          <div className="text-left lg:text-right">
                            <p className="text-[11px] text-slate-400">
                              Tổng thanh toán phòng
                            </p>
                            <p className="text-lg font-medium tabular-nums text-blue-700 dark:text-blue-400">
                              {formatCurrency(inv.totalAmount)}
                            </p>
                            {(() => {
                              const occCount = Math.max(
                                1,
                                getRoomById(inv.roomId)?.occupiedCount ?? getRoomOccupants(inv.roomId).length,
                              );
                              return (
                                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                  Chia {occCount} bạn ≈{" "}
                                  {formatCurrency(
                                    Math.round(inv.totalAmount / occCount),
                                  )}
                                  /người
                                </p>
                              );
                            })()}
                          </div>

                          <div className="flex items-center gap-2">
                            <motion.div
                              whileHover={{ y: -1 }}
                              whileTap={{ scale: 0.97 }}
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                icon={<Printer className="h-4 w-4" />}
                                onClick={() => setPrintInvoiceId(inv.id)}
                              >
                                Xem / In hóa đơn
                              </Button>
                            </motion.div>
                            {inv.status !== "paid" && (
                              <motion.div
                                whileHover={{ y: -1, scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                              >
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon={<QrCode className="h-4 w-4" />}
                                  onClick={() => setQrInvoiceId(inv.id)}
                                >
                                  Thanh toán QR
                                </Button>
                              </motion.div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </Card>
        </motion.div>

        {renderSharedModals()}
      </div>
    );
  }

  // =========================================================================
  // ADMIN VIEW
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#111827] dark:text-[#eef0f5]">
            Điện nước &amp; hóa đơn
          </h1>
          <p className="mt-1.5 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
            Ghi chỉ số điện nước định kỳ, tự động lập hóa đơn, theo dõi công nợ
            và thanh toán VietQR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            icon={<Download className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => handleExportInvoicesCsv(invoices, "ToanKTX")}
          >
            Xuất Excel
          </Button>
          <Button
            variant="outline"
            icon={<Gauge className="h-4 w-4" strokeWidth={1.5} />}
            onClick={openNewUtilityModal}
          >
            Ghi chỉ số mới
          </Button>
          <Button
            variant="primary"
            icon={<FileCheck2 className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => {
              setActiveTab("utilities");
              if (unbilledCountForSelectedMonth > 0) {
                handleBatchGenerate();
              }
            }}
          >
            Lập hóa đơn hàng loạt
            {unbilledCountForSelectedMonth > 0 && (
              <span className="ml-1 font-mono text-xs opacity-80">
                ({unbilledCountForSelectedMonth})
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Top 4 Pure-Number KPI Cards (unslop: no icons, no radial spotlight, sentence case) */}
      <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Tổng thu theo ngày thanh toán ({formatMonthLabel(kpiStats.targetMonth)})
            </p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber
                value={kpiStats.monthlyCollected}
                formatter={formatCurrency}
              />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#16a34a] dark:text-[#4cc38a]">
              {kpiStats.paidCount} hóa đơn đã thanh toán trong tháng
            </p>
            {kpiStats.missingPaidDateCount > 0 && (
              <p className="mt-1 text-xs text-amber-700">
                {kpiStats.missingPaidDateCount} hóa đơn đã thanh toán thiếu ngày thu, chưa được tính.
              </p>
            )}
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Công nợ chưa thu
            </p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber
                value={kpiStats.totalUnpaidAmount}
                formatter={formatCurrency}
              />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#d97706] dark:text-[#eab308]">
              {kpiStats.unpaidCount} hóa đơn chờ thanh toán
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Hóa đơn quá hạn
            </p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#dc2626] dark:text-[#e5484d]">
              <AnimatedNumber value={kpiStats.overdueCount} />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#4b5565] dark:text-[#a3a9b8]">
              Tổng trị giá {formatCurrency(kpiStats.overdueAmount)}
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Phòng chưa lập hóa đơn
            </p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber value={kpiStats.unbilledCount} />
            </p>
            <p className="mt-3 text-xs text-[#6b7487] dark:text-[#7a8296]">
              Đã ghi chỉ số {formatMonthLabel(utilityMonth)}
            </p>
          </Card>
        </StaggerItem>
      </StaggerGroup>

      {/* Animated Sliding Tabs */}
      <SlidingTabs
        layoutId="billing-page-tab"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: "invoices",
            label: "Quản lý Hóa đơn & Công nợ",
            icon: <Receipt className="h-4 w-4" />,
            badge: (
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
                {invoices.length}
              </span>
            ),
          },
          {
            id: "utilities",
            label: "Ghi chỉ số Điện nước hàng tháng",
            icon: <Zap className="h-4 w-4" />,
            badge: (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium",
                  kpiStats.unbilledCount > 0
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-slate-200/80 text-slate-700 dark:bg-white/[0.08] dark:text-slate-300",
                )}
              >
                {kpiStats.unbilledCount > 0
                  ? `${kpiStats.unbilledCount} chưa lập`
                  : utilityReadings.length}
              </span>
            ),
          },
        ]}
      />

      {/* =================================================================== */}
      {/* TAB 1: INVOICES & DEBT MANAGEMENT */}
      {/* =================================================================== */}
      {activeTab === "invoices" && (
        <Card padding="none">
          {/* Filters Toolbar */}
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700/80">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={invoiceSearch}
                onChange={(e) => {
                  setInvoiceSearch(e.target.value);
                  setInvoicePage(1);
                }}
                placeholder="Tìm mã hóa đơn, mã phòng, sinh viên..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-slate-800"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Filter className="h-3.5 w-3.5" />
                Lọc:
              </div>

              <select
                value={invoiceMonth}
                onChange={(e) => {
                  setInvoiceMonth(e.target.value);
                  setInvoicePage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">Tất cả kỳ thu</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              <select
                value={invoiceBuilding}
                onChange={(e) => {
                  setInvoiceBuilding(e.target.value);
                  setInvoicePage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">Tất cả tòa nhà</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <select
                value={invoiceStatus}
                onChange={(e) => {
                  setInvoiceStatus(e.target.value);
                  setInvoicePage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="paid">Đã thanh toán</option>
                <option value="unpaid">Chờ thanh toán</option>
                <option value="overdue">Quá hạn</option>
              </select>
            </div>
          </div>

          {/* Invoices Table */}
          {paginatedInvoices.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Receipt className="h-7 w-7" />}
                title="Không tìm thấy hóa đơn phù hợp"
                description="Thử thay đổi bộ lọc kỳ thu, tòa nhà hoặc từ khóa tìm kiếm."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setInvoiceMonth("all");
                      setInvoiceBuilding("all");
                      setInvoiceStatus("all");
                      setInvoiceSearch("");
                      setInvoicePage(1);
                    }}
                  >
                    Đặt lại bộ lọc
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#111827]/[0.08] bg-[#f5f7fa] text-xs font-medium text-[#6b7487] dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14] dark:text-[#7a8296]">
                      <th className="py-3 px-2.5">Mã HĐ</th>
                      <th className="py-3 px-2.5">Phòng &amp; tòa</th>
                      <th className="py-3 px-2.5">Kỳ thu</th>
                      <th className="py-3 px-2.5">Chi tiết khoản thu</th>
                      <th className="py-3 px-2.5 text-right">Tổng cộng</th>
                      <th className="py-3 px-2.5">Hạn đóng</th>
                      <th className="py-3 px-2.5">Trạng thái</th>
                      <th className="py-3 px-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
                    {paginatedInvoices.map((inv) => {
                      const room = getRoomById(inv.roomId);
                      const building = room
                        ? getBuildingById(room.buildingId)
                        : undefined;
                      const rep = getRepresentativeStudent(inv);
                      const statusMeta = getInvoiceStatusMeta(inv.status);

                      return (
                        <tr
                          key={inv.id}
                          className="transition-colors duration-150 hover:bg-[#f5f7fa] dark:hover:bg-[#1a1e28]/60"
                        >
                          <td className="py-3 px-2.5 align-top whitespace-nowrap">
                            <p className="font-mono text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                              {inv.invoiceCode}
                            </p>
                            {inv.paymentMethod && inv.status === "paid" && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#16a34a] dark:text-[#4cc38a]">
                                <CreditCard className="h-3 w-3" strokeWidth={1.5} />
                                {inv.paymentMethod}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-2.5 align-top">
                            <div className="flex items-center gap-2">
                              <RoomKeyTag
                                code={room?.code || "---"}
                                tone={
                                  inv.status === "paid"
                                    ? "available"
                                    : inv.status === "overdue"
                                      ? "danger"
                                      : "warning"
                                }
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                                  {building?.code || "---"}
                                </p>
                                <p className="max-w-[92px] truncate text-xs text-[#6b7487] dark:text-[#7a8296]">
                                  {rep ? rep.fullName : "Chưa có sinh viên"}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-2.5 align-top whitespace-nowrap font-mono text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                            {inv.month.split("-").reverse().join("/")}
                          </td>

                          <td className="py-3 px-2.5 align-top tabular-nums">
                            <div className="space-y-0.5 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#6b7487] dark:text-[#7a8296]">
                                  Phòng:
                                </span>
                                <span className="font-mono font-medium text-[#111827] dark:text-[#eef0f5]">
                                  {formatCurrency(inv.roomFee)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#6b7487] dark:text-[#7a8296]">
                                  Điện ({inv.electricityUsage}):
                                </span>
                                <span className="font-mono font-medium text-[#111827] dark:text-[#eef0f5]">
                                  {formatCurrency(inv.electricityFee)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#6b7487] dark:text-[#7a8296]">
                                  Nước + DV:
                                </span>
                                <span className="font-mono font-medium text-[#111827] dark:text-[#eef0f5]">
                                  {formatCurrency(
                                    inv.waterFee + inv.serviceFee,
                                  )}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-2.5 align-top text-right whitespace-nowrap tabular-nums">
                            <span className="font-mono text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                              {formatCurrency(inv.totalAmount)}
                            </span>
                          </td>

                          <td className="py-3 px-2.5 align-top whitespace-nowrap text-xs tabular-nums">
                            <p className="font-mono text-[#111827] dark:text-[#eef0f5]">
                              {formatDate(inv.dueDate)}
                            </p>
                            {inv.paidAt && (
                              <p className="text-[11px] text-[#16a34a] dark:text-[#4cc38a]">
                                Thu: {formatDate(inv.paidAt)}
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-2.5 align-top whitespace-nowrap">
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.label}
                            </Badge>
                          </td>

                          <td className="py-3 px-2.5 align-top text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                className="px-2"
                                icon={<QrCode className="h-3.5 w-3.5" strokeWidth={1.5} />}
                                onClick={() => setQrInvoiceId(inv.id)}
                                title="Mã QR thanh toán"
                              >
                                QR
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="px-2"
                                icon={<Printer className="h-3.5 w-3.5" strokeWidth={1.5} />}
                                onClick={() => setPrintInvoiceId(inv.id)}
                                title="Xem / In hóa đơn"
                              >
                                In
                              </Button>
                              {inv.status !== "paid" && (
                                <Button
                                  variant="success"
                                  size="sm"
                                  className="px-2"
                                  icon={<CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
                                  onClick={() => setConfirmPayInvoice(inv)}
                                  title="Xác nhận thu tiền mặt"
                                >
                                  Thu
                                </Button>
                              )}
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
                  currentPage={safeInvoicePage}
                  totalPages={invoiceTotalPages}
                  totalItems={filteredInvoices.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setInvoicePage}
                />
              </div>
            </>
          )}
        </Card>
      )}

      {/* =================================================================== */}
      {/* TAB 2: MONTHLY UTILITY READINGS */}
      {/* =================================================================== */}
      {activeTab === "utilities" && (
        <div className="space-y-4">
          {batchMessage && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{batchMessage}</span>
            </div>
          )}

          <Card padding="none">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700/80">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={utilityMonth}
                  onChange={(e) => {
                    setUtilityMonth(e.target.value);
                    setUtilityPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                  <option value="all">Tất cả kỳ ghi</option>
                </select>

                <select
                  value={utilityBuilding}
                  onChange={(e) => {
                    setUtilityBuilding(e.target.value);
                    setUtilityPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">Tất cả tòa nhà</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  value={utilityBilledFilter}
                  onChange={(e) => {
                    setUtilityBilledFilter(
                      e.target.value as "all" | "unbilled" | "billed",
                    );
                    setUtilityPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="unbilled">Chưa lập hóa đơn</option>
                  <option value="billed">Đã lập hóa đơn</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={openNewUtilityModal}
                >
                  Ghi chỉ số mới
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<FileCheck2 className="h-4 w-4" />}
                  disabled={
                    utilityMonth === "all" ||
                    unbilledCountForSelectedMonth === 0
                  }
                  onClick={handleBatchGenerate}
                >
                  Lập hóa đơn hàng loạt (
                  {utilityMonth === "all" ? 0 : unbilledCountForSelectedMonth})
                </Button>
              </div>
            </div>

            {/* Table */}
            {paginatedReadings.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Gauge className="h-7 w-7" />}
                  title="Chưa có bản ghi chỉ số điện nước"
                  description="Bắt đầu ghi chỉ số điện nước định kỳ cho các phòng để tự động tính hóa đơn hàng tháng."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openNewUtilityModal}
                    >
                      + Ghi chỉ số mới
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-400">
                        <th className="py-3 px-2.5">Phòng &amp; Tòa</th>
                        <th className="py-3 px-2.5">Kỳ ghi</th>
                        <th className="py-3 px-2.5">Điện (kWh)</th>
                        <th className="py-3 px-2.5">Nước (m³)</th>
                        <th className="py-3 px-2.5 text-right">Điện+Nước+DV</th>
                        <th className="py-3 px-2.5 text-right">Tiền phòng</th>
                        <th className="py-3 px-2.5 text-right">Ước tính HĐ</th>
                        <th className="py-3 px-2.5">Trạng thái</th>
                        <th className="py-3 px-2.5 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-700/70">
                      {paginatedReadings.map((reading) => {
                        const calc = getReadingTotals(reading);
                        const building = calc.room
                          ? getBuildingById(calc.room.buildingId)
                          : undefined;
                        const linkedInvoice = invoices.find(
                          (inv) =>
                            inv.roomId === reading.roomId &&
                            inv.month === reading.month,
                        );

                        return (
                          <tr
                            key={reading.id}
                            className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-3 px-2.5">
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex h-7 shrink-0 items-center rounded-md bg-blue-600/10 px-2 font-mono text-xs font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                                  {calc.room?.code || "---"}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[90px]">
                                  {building?.code || "---"}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                              {formatMonthLabel(reading.month)}
                            </td>

                            <td className="py-3 px-2.5 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <Zap className="h-3.5 w-3.5 text-amber-500" />
                                <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                                  {calc.elecUsage} kWh
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {reading.prevElectricity}→
                                {reading.currElectricity} ·{" "}
                                {formatCurrency(calc.elecCost)}
                              </p>
                            </td>

                            <td className="py-3 px-2.5 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <Droplets className="h-3.5 w-3.5 text-sky-500" />
                                <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                                  {calc.waterUsage} m³
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {reading.prevWater}→{reading.currWater} ·{" "}
                                {formatCurrency(calc.waterCost)}
                              </p>
                            </td>

                            <td className="py-3 px-2.5 text-right whitespace-nowrap font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                              <p>{formatCurrency(calc.utilityAndService)}</p>
                              <p className="text-[10px] text-slate-400">
                                DV: {formatCurrency(reading.serviceFee)}
                              </p>
                            </td>

                            <td className="py-3 px-2.5 text-right whitespace-nowrap text-slate-700 dark:text-slate-300 tabular-nums">
                              {formatCurrency(calc.roomRent)}
                            </td>

                            <td className="py-3 px-2.5 text-right whitespace-nowrap tabular-nums">
                              <span className="font-medium text-blue-600 dark:text-blue-400">
                                {formatCurrency(calc.grandTotal)}
                              </span>
                            </td>

                            <td className="py-3 px-2.5 whitespace-nowrap">
                              {reading.billed ? (
                                <Badge variant="success" dot>
                                  Đã lập HĐ
                                </Badge>
                              ) : (
                                <Badge variant="warning" dot>
                                  Chưa lập HĐ
                                </Badge>
                              )}
                            </td>

                            <td className="py-3 px-2.5 text-right whitespace-nowrap">
                              {!reading.billed ? (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="px-2.5"
                                  icon={<Receipt className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    generateInvoiceFromReading(reading.id)
                                  }
                                >
                                  Lập HĐ
                                </Button>
                              ) : linkedInvoice ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  icon={<Printer className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    setPrintInvoiceId(linkedInvoice.id)
                                  }
                                >
                                  Xem HĐ
                                </Button>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Đã xuất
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
                    currentPage={safeUtilityPage}
                    totalPages={utilityTotalPages}
                    totalItems={filteredReadings.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setUtilityPage}
                  />
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* NEW UTILITY READING MODAL (WITH LIVE AUTO-CALCULATED PREVIEW) */}
      {/* =================================================================== */}
      <Modal
        isOpen={isUtilityModalOpen}
        onClose={() => setIsUtilityModalOpen(false)}
        title="Ghi chỉ số Điện nước hàng tháng"
        subtitle="Hệ thống tự động tính sản lượng tiêu thụ và ước tính tổng hóa đơn theo thời gian thực"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setIsUtilityModalOpen(false)}
            >
              Hủy bỏ
            </Button>
            <Button
              variant="primary"
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={handleSaveUtilityReading}
            >
              Lưu chỉ số điện nước
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSaveUtilityReading} className="space-y-5">
          {readingError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {readingError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Chọn phòng KTX
              </label>
              <select
                value={readingForm.roomId}
                onChange={(e) => handleReadingRoomChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {rooms.map((room) => {
                  const b = getBuildingById(room.buildingId);
                  return (
                    <option key={room.id} value={room.id}>
                      Phòng {room.code} — {b?.code} (
                      {formatCurrency(room.pricePerMonth)}/tháng)
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kỳ thu (Tháng/Năm)
              </label>
              <input
                type="month"
                value={readingForm.month}
                onChange={(e) =>
                  setReadingForm((prev) => ({ ...prev, month: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Electricity Row */}
          <div className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-4 dark:border-amber-800/40 dark:bg-amber-950/20">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-300">
              <Zap className="h-4 w-4 text-amber-500" />
              Chỉ số Điện (kWh)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Chỉ số cũ
                </label>
                <input
                  type="number"
                  min={0}
                  value={readingForm.prevElectricity}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      prevElectricity: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Chỉ số mới
                </label>
                <input
                  type="number"
                  min={0}
                  value={readingForm.currElectricity}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      currElectricity: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Đơn giá (đ/kWh)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={readingForm.electricityRate}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      electricityRate: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Water & Service Row */}
          <div className="rounded-2xl border border-sky-200/70 bg-sky-50/40 p-4 dark:border-sky-800/40 dark:bg-sky-950/20">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-sky-800 dark:text-sky-300">
              <Droplets className="h-4 w-4 text-sky-500" />
              Chỉ số Nước (m³) & Phí dịch vụ
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nước cũ
                </label>
                <input
                  type="number"
                  min={0}
                  value={readingForm.prevWater}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      prevWater: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nước mới
                </label>
                <input
                  type="number"
                  min={0}
                  value={readingForm.currWater}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      currWater: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Đơn giá (đ/m³)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={readingForm.waterRate}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      waterRate: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Phí DV & Net (đ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={readingForm.serviceFee}
                  onChange={(e) =>
                    setReadingForm((prev) => ({
                      ...prev,
                      serviceFee: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* LIVE AUTO-CALCULATED BILL PREVIEW */}
          <div className="rounded-xl border border-[#111827]/[0.08] bg-[#f5f7fa] p-4 dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14]">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                <Gauge
                  className="h-3.5 w-3.5 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                Dự tính hóa đơn tự động
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Phòng {readingPreview.room?.code || "---"} ·{" "}
                {formatMonthLabel(readingForm.month)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
              <div className="rounded-xl bg-white/80 p-2.5 dark:bg-slate-800/80">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tiền phòng
                </p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-white">
                  {formatCurrency(readingPreview.roomRent)}
                </p>
              </div>
              <div className="rounded-xl bg-white/80 p-2.5 dark:bg-slate-800/80">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tiền điện ({readingPreview.elecUsage} kWh)
                </p>
                <p className="mt-0.5 font-medium text-amber-600 dark:text-amber-400">
                  {formatCurrency(readingPreview.elecCost)}
                </p>
              </div>
              <div className="rounded-xl bg-white/80 p-2.5 dark:bg-slate-800/80">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tiền nước ({readingPreview.waterUsage} m³)
                </p>
                <p className="mt-0.5 font-medium text-sky-600 dark:text-sky-400">
                  {formatCurrency(readingPreview.waterCost)}
                </p>
              </div>
              <div className="rounded-xl bg-white/80 p-2.5 dark:bg-slate-800/80">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Dịch vụ & Net
                </p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-white">
                  {formatCurrency(readingForm.serviceFee)}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-indigo-200/70 pt-3 dark:border-indigo-800/50">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Tổng cộng dự kiến
              </span>
              <span className="text-xl font-medium text-blue-800 dark:text-indigo-300">
                {formatCurrency(readingPreview.total)}
              </span>
            </div>
          </div>
        </form>
      </Modal>

      {renderSharedModals()}
    </div>
  );
}

export default BillingPage;
