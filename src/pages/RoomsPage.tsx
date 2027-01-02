import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  Building2,
  DoorOpen,
  Search,
  Plus,
  Users,
  BedDouble,
  Wrench,
  CheckCircle2,
  ArrowRightLeft,
  UserPlus,
  Layers,
  Filter,
  RotateCcw,
  Wifi,
  Phone,
  MapPin,
  GraduationCap,
  ShieldCheck,
  Home,
  ArrowRight,
  Info,
} from "lucide-react";
import { AnimatedBar } from "../components/motion/MotionPrimitives";
import { useDorm } from "../context/DormContext";
import { Card, Badge, Button, Modal, EmptyState } from "../components/ui";
import { RoomKeyTag, type RoomKeyTone } from "../components/ui/RoomKeyTag";
const LazyStudentRoomsExperience =
  import.meta.env.VITE_APP_PORTAL === "admin"
    ? null
    : lazy(() =>
        import("../components/student/StudentRoomsExperience").then((m) => ({
          default: m.StudentRoomsExperience,
        }))
      );
import { formatCurrency, cn } from "../utils/format";
import type { Building, Room, RoomStatus, RoomType } from "../types";

const DEFAULT_AMENITIES = [
  "Điều hòa",
  "Bình nóng lạnh",
  "Wifi tốc độ cao",
  "Tủ đồ cá nhân",
  "Bàn học",
  "Ban công",
  "WC khép kín",
  "Quạt trần",
];

const SUGGESTED_PRICE_BY_TYPE: Record<RoomType, number> = {
  4: 1200000,
  6: 650000,
  8: 450000,
  10: 1000000,
};

function getRoomStatusMeta(status: RoomStatus): {
  label: string;
  variant: "success" | "warning" | "danger";
  borderClass: string;
  bgAccent: string;
} {
  switch (status) {
    case "available":
      return {
        label: "Còn chỗ",
        variant: "success",
        borderClass:
          "border-emerald-200/80 hover:border-emerald-400 dark:border-emerald-900/60 dark:hover:border-emerald-600",
        bgAccent: "bg-emerald-500",
      };
    case "almost_full":
      return {
        label: "Sắp đầy",
        variant: "warning",
        borderClass:
          "border-amber-200/80 hover:border-amber-400 dark:border-amber-900/60 dark:hover:border-amber-600",
        bgAccent: "bg-amber-500",
      };
    case "full":
      return {
        label: "Đã đầy",
        variant: "danger",
        borderClass:
          "border-rose-200/80 hover:border-rose-400 dark:border-rose-900/60 dark:hover:border-rose-600",
        bgAccent: "bg-rose-500",
      };
    case "maintenance":
      return {
        label: "Bảo trì",
        variant: "danger",
        borderClass:
          "border-rose-300 hover:border-rose-500 dark:border-rose-800 dark:hover:border-rose-600 bg-rose-50/30 dark:bg-rose-950/10",
        bgAccent: "bg-rose-600",
      };
  }
}

export const RoomsPage: React.FC = () => {
  const {
    user,
    currentStudent,
    globalSearch,
    setActivePage,
    buildings,
    rooms,
    students,
    getRoomOccupants,
    getRoomEffectiveStatus,
    getBuildingById,
    getRoomById,
    addBuilding,
    addRoom,
    updateRoomStatus,
    assignStudentToRoom,
    transferStudentRoom,
  } = useDorm();

  // Admin filters
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [floorFilter, setFloorFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Sync Header global search when user jumps from quick search
  useEffect(() => {
    if (globalSearch.trim()) {
      setSearchQuery(globalSearch);
    }
  }, [globalSearch]);

  // Modals
  const [detailRoomId, setDetailRoomId] = useState<string | null>(null);
  const [assignStudentId, setAssignStudentId] = useState<string>("");
  const [transferringStudentId, setTransferringStudentId] = useState<
    string | null
  >(null);
  const [transferTargetRoomId, setTransferTargetRoomId] = useState<string>("");
  const [maintenanceNoteInput, setMaintenanceNoteInput] = useState<string>("");

  // Add Building modal state
  const [isAddBuildingOpen, setIsAddBuildingOpen] = useState(false);
  const [newBuilding, setNewBuilding] = useState<{
    code: string;
    name: string;
    gender: Building["gender"];
    floors: number;
    managerName: string;
    description: string;
  }>({
    code: "",
    name: "",
    gender: "Nam",
    floors: 4,
    managerName: "",
    description: "",
  });

  // Add Room modal state
  const [isAddRoomOpen, setIsAddRoomOpen] = useState(false);
  const [newRoom, setNewRoom] = useState<{
    buildingId: string;
    code: string;
    floor: number;
    type: RoomType;
    pricePerMonth: number;
    amenities: string[];
    note: string;
  }>({
    buildingId: buildings[0]?.id ?? "",
    code: "",
    floor: 1,
    type: 6,
    pricePerMonth: SUGGESTED_PRICE_BY_TYPE[6],
    amenities: ["Điều hòa", "Wifi tốc độ cao", "Tủ đồ cá nhân", "Bàn học"],
    note: "",
  });

  useEffect(() => {
    if (!newRoom.buildingId && buildings.length > 0) {
      setNewRoom((prev) => ({ ...prev, buildingId: buildings[0].id }));
    }
  }, [buildings, newRoom.buildingId]);

  const selectedRoom = useMemo(
    () =>
      detailRoomId ? (rooms.find((r) => r.id === detailRoomId) ?? null) : null,
    [detailRoomId, rooms],
  );

  // Per-building summary statistics
  const buildingSummaries = useMemo(() => {
    return buildings.map((b) => {
      const bRooms = rooms.filter((r) => r.buildingId === b.id);
      let capacity = 0;
      let occupied = 0;
      let availableRooms = 0;
      bRooms.forEach((r) => {
        const eff = getRoomEffectiveStatus(r);
        if (eff !== "maintenance") {
          const occ = r.occupiedCount ?? getRoomOccupants(r.id).length;
          capacity += r.capacity;
          occupied += occ;
          if (occ < r.capacity) availableRooms += 1;
        }
      });
      const rate = capacity > 0 ? Math.round((occupied / capacity) * 100) : 0;
      return {
        building: b,
        totalRooms: bRooms.length,
        availableRooms,
        capacity,
        occupied,
        emptyBeds: Math.max(0, capacity - occupied),
        rate,
      };
    });
  }, [buildings, rooms, getRoomEffectiveStatus, getRoomOccupants]);

  const availableFloors = useMemo(() => {
    const floorSet = new Set<number>();
    rooms
      .filter(
        (r) =>
          selectedBuildingId === "all" || r.buildingId === selectedBuildingId,
      )
      .forEach((r) => floorSet.add(r.floor));
    return Array.from(floorSet).sort((a, b) => a - b);
  }, [rooms, selectedBuildingId]);

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (
        selectedBuildingId !== "all" &&
        room.buildingId !== selectedBuildingId
      )
        return false;
      if (floorFilter !== "all" && room.floor !== Number(floorFilter))
        return false;
      if (typeFilter !== "all" && room.type !== Number(typeFilter))
        return false;
      const effStatus = getRoomEffectiveStatus(room);
      if (statusFilter !== "all" && effStatus !== statusFilter) return false;
      if (q) {
        const b = getBuildingById(room.buildingId);
        const occupants = getRoomOccupants(room.id);
        const matchCode = room.code.toLowerCase().includes(q);
        const matchBuilding =
          b?.code.toLowerCase().includes(q) ||
          b?.name.toLowerCase().includes(q);
        const matchStudent = occupants.some(
          (s) =>
            s.fullName.toLowerCase().includes(q) ||
            s.studentCode.toLowerCase().includes(q),
        );
        if (!matchCode && !matchBuilding && !matchStudent) return false;
      }
      return true;
    });
  }, [
    rooms,
    selectedBuildingId,
    floorFilter,
    typeFilter,
    statusFilter,
    searchQuery,
    getRoomEffectiveStatus,
    getBuildingById,
    getRoomOccupants,
  ]);

  // Group filtered rooms by Building -> Floor
  const groupedRooms = useMemo(() => {
    return buildings
      .filter(
        (b) => selectedBuildingId === "all" || b.id === selectedBuildingId,
      )
      .map((building) => {
        const bRooms = filteredRooms.filter(
          (r) => r.buildingId === building.id,
        );
        const floorMap = new Map<number, Room[]>();
        bRooms.forEach((r) => {
          const list = floorMap.get(r.floor) ?? [];
          list.push(r);
          floorMap.set(r.floor, list);
        });
        const floors = Array.from(floorMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([floor, fRooms]) => ({
            floor,
            rooms: fRooms.sort((a, b) => a.code.localeCompare(b.code)),
          }));
        return {
          building,
          floors,
          totalMatched: bRooms.length,
        };
      })
      .filter((g) => g.totalMatched > 0);
  }, [buildings, filteredRooms, selectedBuildingId]);

  // Unassigned active/pending students for Room Detail Modal
  const unassignedStudents = useMemo(() => {
    return students
      .filter(
        (s) =>
          s.roomId === null &&
          (s.status === "active" || s.status === "pending"),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [students]);

  // Rooms with available beds for transfer selector
  const roomsWithFreeBeds = useMemo(() => {
    return rooms
      .filter((r) => {
        if (selectedRoom && r.id === selectedRoom.id) return false;
        const eff = getRoomEffectiveStatus(r);
        if (eff === "maintenance") return false;
        return getRoomOccupants(r.id).length < r.capacity;
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [rooms, selectedRoom, getRoomEffectiveStatus, getRoomOccupants]);

  const hasActiveFilters =
    selectedBuildingId !== "all" ||
    searchQuery.trim() !== "" ||
    floorFilter !== "all" ||
    typeFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSelectedBuildingId("all");
    setSearchQuery("");
    setFloorFilter("all");
    setTypeFilter("all");
    setStatusFilter("all");
  };

  const openRoomDetail = (room: Room) => {
    setDetailRoomId(room.id);
    setAssignStudentId("");
    setTransferringStudentId(null);
    setTransferTargetRoomId("");
    setMaintenanceNoteInput(room.note ?? "");
  };

  const handleAssignStudent = () => {
    if (!selectedRoom || !assignStudentId) return;
    const ok = assignStudentToRoom(assignStudentId, selectedRoom.id);
    if (ok) {
      setAssignStudentId("");
    }
  };

  const handleConfirmTransfer = (studentId: string) => {
    if (!transferTargetRoomId) return;
    const ok = transferStudentRoom(studentId, transferTargetRoomId);
    if (ok) {
      setTransferringStudentId(null);
      setTransferTargetRoomId("");
    }
  };

  const handleToggleMaintenance = () => {
    if (!selectedRoom) return;
    const effStatus = getRoomEffectiveStatus(selectedRoom);
    if (effStatus === "maintenance") {
      updateRoomStatus(selectedRoom.id, "available", "");
    } else {
      updateRoomStatus(
        selectedRoom.id,
        "maintenance",
        maintenanceNoteInput.trim() || "Đang bảo trì kỹ thuật định kỳ",
      );
    }
  };

  const handleCreateBuilding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBuilding.code.trim() || !newBuilding.name.trim()) return;
    addBuilding({
      code: newBuilding.code.trim().toUpperCase(),
      name: newBuilding.name.trim(),
      gender: newBuilding.gender,
      floors: Math.max(1, Number(newBuilding.floors) || 1),
      managerName: newBuilding.managerName.trim() || "Ban Quản lý KTX",
      description:
        newBuilding.description.trim() || "Khu nội trú sinh viên tiêu chuẩn",
    });
    setIsAddBuildingOpen(false);
    setNewBuilding({
      code: "",
      name: "",
      gender: "Nam",
      floors: 4,
      managerName: "",
      description: "",
    });
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoom.buildingId || !newRoom.code.trim()) return;
    addRoom({
      buildingId: newRoom.buildingId,
      code: newRoom.code.trim().toUpperCase(),
      floor: Math.max(1, Number(newRoom.floor) || 1),
      type: newRoom.type,
      capacity: newRoom.type,
      pricePerMonth: Math.max(100000, Number(newRoom.pricePerMonth) || 450000),
      status: "available",
      amenities: newRoom.amenities,
      note: newRoom.note.trim() || undefined,
    });
    setIsAddRoomOpen(false);
    setNewRoom({
      buildingId: buildings[0]?.id ?? "",
      code: "",
      floor: 1,
      type: 6,
      pricePerMonth: SUGGESTED_PRICE_BY_TYPE[6],
      amenities: ["Điều hòa", "Wifi tốc độ cao", "Tủ đồ cá nhân", "Bàn học"],
      note: "",
    });
  };

  const toggleAmenity = (amenity: string) => {
    setNewRoom((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter((a) => a !== amenity)
        : [...prev.amenities, amenity],
    }));
  };

  // =========================================================================
  // STUDENT VIEW
  // =========================================================================
  if (user?.role === "student" && LazyStudentRoomsExperience) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#1d4ed8] border-t-transparent" />
          </div>
        }
      >
        <LazyStudentRoomsExperience buildingSummaries={buildingSummaries} />
      </Suspense>
    );
  }
  // =========================================================================
  // ADMIN VIEW (BAN QUẢN LÝ KTX)
  // =========================================================================
  const totalSummaryCapacity = buildingSummaries.reduce(
    (s, b) => s + b.capacity,
    0,
  );
  const totalSummaryOccupied = buildingSummaries.reduce(
    (s, b) => s + b.occupied,
    0,
  );
  const overallRate =
    totalSummaryCapacity > 0
      ? Math.round((totalSummaryOccupied / totalSummaryCapacity) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#111827] dark:text-[#eef0f5]">
            Tòa nhà &amp; sơ đồ phòng ở
          </h1>
          <p className="mt-1.5 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
            Theo dõi giường trống theo từng tòa và tầng, xếp phòng mới và chuyển
            phòng sinh viên
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            icon={<Building2 className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => setIsAddBuildingOpen(true)}
          >
            Thêm tòa nhà
          </Button>
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => setIsAddRoomOpen(true)}
          >
            Thêm phòng mới
          </Button>
        </div>
      </div>

      {/* Building Selector Summary Cards (quiet Ink surface, no bouncy lift) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setSelectedBuildingId("all");
            setFloorFilter("all");
          }}
          className={cn(
            "text-left rounded-xl border p-4 transition-colors duration-150 ease-unslop active:scale-[0.99]",
            selectedBuildingId === "all"
              ? "border-[#1d4ed8]/50 bg-white ring-1 ring-[#1d4ed8]/20 dark:border-[#60a5fa]/50 dark:bg-[#1a1e28] dark:ring-[#60a5fa]/20"
              : "border-[#111827]/[0.08] bg-white hover:bg-[#f5f7fa] dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c] dark:hover:bg-[#1a1e28]/70",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#6b7487] dark:text-[#7a8296]">
              Toàn khu KTX
            </span>
            <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
              {buildings.length} tòa
            </span>
          </div>
          <p className="mt-2 text-base font-medium text-[#111827] dark:text-[#eef0f5]">
            Tất cả tòa nhà
          </p>
          <div className="mt-2 flex items-center justify-between text-xs text-[#4b5565] dark:text-[#a3a9b8] tabular-nums">
            <span>
              {totalSummaryOccupied}/{totalSummaryCapacity} giường
            </span>
            <span className="font-mono font-medium text-[#1d4ed8] dark:text-[#93c5fd]">
              {overallRate}%
            </span>
          </div>
          <div className="mt-2">
            <AnimatedBar
              percent={overallRate}
              className="bg-[#1d4ed8] dark:bg-[#60a5fa]"
            />
          </div>
        </button>

        {buildingSummaries.map(
          ({ building, occupied, capacity, emptyBeds, rate }) => {
            const isSelected = selectedBuildingId === building.id;
            return (
              <button
                key={building.id}
                type="button"
                onClick={() => {
                  setSelectedBuildingId(building.id);
                  setFloorFilter("all");
                }}
                className={cn(
                  "text-left rounded-xl border p-4 transition-colors duration-150 ease-unslop active:scale-[0.99]",
                  isSelected
                    ? "border-[#1d4ed8]/50 bg-white ring-1 ring-[#1d4ed8]/20 dark:border-[#60a5fa]/50 dark:bg-[#1a1e28] dark:ring-[#60a5fa]/20"
                    : "border-[#111827]/[0.08] bg-white hover:bg-[#f5f7fa] dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c] dark:hover:bg-[#1a1e28]/70",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                    Tòa {building.code} · {building.floors} tầng
                  </span>
                  <span className="text-xs text-[#6b7487] dark:text-[#7a8296]">
                    {building.gender}
                  </span>
                </div>
                <p className="mt-2 text-base font-medium text-[#111827] dark:text-[#eef0f5] truncate">
                  {building.name}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-[#4b5565] dark:text-[#a3a9b8] tabular-nums">
                  <span>
                    {occupied}/{capacity} giường ({emptyBeds} trống)
                  </span>
                  <span className="font-mono font-medium text-[#111827] dark:text-[#eef0f5]">
                    {rate}%
                  </span>
                </div>
                <div className="mt-2">
                  <AnimatedBar
                    percent={rate}
                    className={cn(
                      rate >= 90
                        ? "bg-[#dc2626] dark:bg-[#e5484d]"
                        : rate >= 70
                          ? "bg-[#d97706] dark:bg-[#eab308]"
                          : "bg-[#1d4ed8] dark:bg-[#60a5fa]",
                    )}
                  />
                </div>
              </button>
            );
          },
        )}
      </div>

      {/* Filter Bar */}
      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã phòng (VD: A1-101), tên hoặc MSSV sinh viên..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Filter className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lọc:</span>
            </div>

            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="all">Tất cả tầng</option>
              {availableFloors.map((fl) => (
                <option key={fl} value={fl}>
                  Tầng {fl}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="all">Tất cả loại phòng</option>
              <option value="4">Phòng 4 người</option>
              <option value="6">Phòng 6 người</option>
              <option value="8">Phòng 8 người</option>
              <option value="10">Phòng 10 người</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="available">Còn chỗ</option>
              <option value="almost_full">Sắp đầy</option>
              <option value="full">Đã đầy</option>
              <option value="maintenance">Bảo trì</option>
            </select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                Đặt lại
              </Button>
            )}
          </div>
        </div>

        {/* Status Legend */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Còn
              chỗ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Sắp đầy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Đã đầy /
              Bảo trì
            </span>
          </div>
          <span>
            Hiển thị{" "}
            <strong className="text-slate-800 dark:text-white">
              {filteredRooms.length}
            </strong>{" "}
            / {rooms.length} phòng · Nhấn vào phòng để xếp hoặc chuyển sinh viên
          </span>
        </div>
      </Card>

      {/* Floor-by-Floor Visual Room Grid */}
      {groupedRooms.length === 0 ? (
        <Card>
          <EmptyState
            icon={<DoorOpen className="h-8 w-8 text-slate-400" />}
            title="Không tìm thấy phòng phù hợp"
            description="Thử thay đổi bộ lọc tòa nhà, tầng, loại phòng hoặc từ khóa tìm kiếm."
            action={
              <Button variant="outline" onClick={resetFilters}>
                Xóa bộ lọc
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {groupedRooms.map(({ building, floors }) => (
            <div key={building.id} className="space-y-4">
              {/* Building Section Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white font-medium shadow-sm">
                    {building.code}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-medium text-slate-900 dark:text-white">
                        {building.name}
                      </h2>
                      <Badge
                        variant={
                          building.gender === "Nam"
                            ? "info"
                            : building.gender === "Nữ"
                              ? "indigo"
                              : "success"
                        }
                      >
                        Khu {building.gender}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Quản lý: {building.managerName} · {building.description}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {floors.reduce((s, f) => s + f.rooms.length, 0)} phòng hiển
                  thị
                </span>
              </div>

              {/* Floors inside Building */}
              <div className="space-y-5">
                {floors.map(({ floor, rooms: floorRooms }) => {
                  const floorFreeBeds = floorRooms.reduce((sum, r) => {
                    if (getRoomEffectiveStatus(r) === "maintenance") return sum;
                    return (
                      sum +
                      Math.max(0, r.capacity - getRoomOccupants(r.id).length)
                    );
                  }, 0);

                  return (
                    <div
                      key={`${building.id}-fl-${floor}`}
                      className="space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-medium text-blue-800 dark:text-indigo-300">
                          <Layers className="h-3.5 w-3.5" />
                          <span>Tầng {floor}</span>
                        </div>
                        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {floorRooms.length} phòng ·{" "}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {floorFreeBeds} giường trống
                          </strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {floorRooms.map((room) => {
                          const occupants = getRoomOccupants(room.id);
                          const effStatus = getRoomEffectiveStatus(room);
                          const meta = getRoomStatusMeta(effStatus);
                          const emptyBeds = Math.max(
                            0,
                            room.capacity - occupants.length,
                          );

                          const keyTone: RoomKeyTone =
                            effStatus === "available"
                              ? "available"
                              : effStatus === "almost_full"
                                ? "warning"
                                : "danger";

                          return (
                            <button
                              key={room.id}
                              type="button"
                              onClick={() => openRoomDetail(room)}
                              className="group flex flex-col justify-between text-left rounded-xl border border-[#111827]/[0.08] bg-white p-4 shadow-card transition-[background-color,border-color,transform] duration-150 ease-unslop hover:border-[#111827]/[0.18] hover:bg-[#f5f7fa]/50 active:scale-[0.985] dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c] dark:shadow-none dark:hover:border-[#eef0f5]/[0.18] dark:hover:bg-[#1a1e28]/60"
                            >
                              <div>
                                {/* Header: Signature RoomKeyTag + Status */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-2">
                                      <RoomKeyTag
                                        code={room.code}
                                        tone={keyTone}
                                        size="md"
                                      />
                                      <span className="text-xs text-[#6b7487] dark:text-[#7a8296]">
                                        Tầng {room.floor}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                                      <span>{room.type} người</span>
                                      <span>·</span>
                                      <span className="font-mono font-medium tabular-nums text-[#111827] dark:text-[#eef0f5]">
                                        {formatCurrency(room.pricePerMonth)}
                                      </span>
                                    </div>
                                  </div>
                                  <Badge variant={meta.variant} dot>
                                    {meta.label}
                                  </Badge>
                                </div>

                                {/* Visual Bed Slots */}
                                <div className="mt-4">
                                  {effStatus === "maintenance" ? (
                                    <div className="flex items-center gap-2 rounded-lg border border-[#dc2626]/20 bg-[#dc2626]/[0.06] px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/25 dark:bg-[#e5484d]/10 dark:text-[#e5484d]">
                                      <Wrench
                                        className="h-3.5 w-3.5 shrink-0"
                                        strokeWidth={1.5}
                                      />
                                      <span className="line-clamp-1">
                                        {room.note ||
                                          "Phòng đang tạm ngưng để bảo trì"}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                      {Array.from({
                                        length: room.capacity,
                                      }).map((_, idx) => {
                                        const isOccupied =
                                          idx < occupants.length;
                                        return (
                                          <div
                                            key={idx}
                                            title={
                                              isOccupied
                                                ? occupants[idx].fullName
                                                : "Giường trống"
                                            }
                                            className={cn(
                                              "flex h-7 w-7 items-center justify-center rounded-[6px] border",
                                              isOccupied
                                                ? "border-[#111827] bg-[#111827] text-white dark:border-[#eef0f5] dark:bg-[#eef0f5] dark:text-[#0b0d14]"
                                                : "border-dashed border-[#111827]/20 bg-[#f5f7fa] text-[#6b7487] dark:border-[#eef0f5]/20 dark:bg-[#0b0d14] dark:text-[#7a8296]",
                                            )}
                                          >
                                            <BedDouble
                                              className="h-3.5 w-3.5"
                                              strokeWidth={1.5}
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Card Footer */}
                              <div className="mt-4 pt-3 border-t border-[#111827]/[0.06] dark:border-[#eef0f5]/[0.06] flex items-center justify-between text-xs tabular-nums">
                                <span className="font-mono text-[#4b5565] dark:text-[#a3a9b8]">
                                  {occupants.length}/{room.capacity} giường
                                </span>
                                {effStatus === "maintenance" ? (
                                  <span className="text-[#dc2626] dark:text-[#e5484d]">
                                    Tạm khóa
                                  </span>
                                ) : emptyBeds > 0 ? (
                                  <span className="text-[#16a34a] dark:text-[#4cc38a]">
                                    Trống {emptyBeds} chỗ
                                  </span>
                                ) : (
                                  <span className="text-[#6b7487] dark:text-[#7a8296]">
                                    Đủ sinh viên
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =================================================================== */}
      {/* ROOM DETAIL MODAL (Inspect, Toggle Maintenance, Assign & Transfer) */}
      {/* =================================================================== */}
      <Modal
        isOpen={Boolean(selectedRoom)}
        onClose={() => {
          setDetailRoomId(null);
          setTransferringStudentId(null);
        }}
        title={
          selectedRoom
            ? `Chi tiết Phòng ${selectedRoom.code}`
            : "Chi tiết phòng"
        }
        subtitle={
          selectedRoom
            ? `${getBuildingById(selectedRoom.buildingId)?.name ?? ""} · Tầng ${selectedRoom.floor} · Loại phòng ${selectedRoom.type} người`
            : undefined
        }
        size="lg"
      >
        {selectedRoom &&
          (() => {
            const occupants = getRoomOccupants(selectedRoom.id);
            const effStatus = getRoomEffectiveStatus(selectedRoom);
            const meta = getRoomStatusMeta(effStatus);
            const freeBeds = Math.max(
              0,
              selectedRoom.capacity - occupants.length,
            );
            const building = getBuildingById(selectedRoom.buildingId);

            return (
              <div className="space-y-6">
                {/* Top Specs Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Trạng thái
                    </p>
                    <div className="mt-1.5">
                      <Badge variant={meta.variant} dot>
                        {meta.label}
                      </Badge>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Công suất
                    </p>
                    <p className="mt-1 text-base font-medium text-slate-900 dark:text-white">
                      {occupants.length}/{selectedRoom.capacity} giường
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Giá thuê/tháng
                    </p>
                    <p className="mt-1 text-base font-medium text-blue-700 dark:text-blue-400">
                      {formatCurrency(selectedRoom.pricePerMonth)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Khu vực
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {building?.code} ({building?.gender})
                    </p>
                  </div>
                </div>

                {/* Amenities Tags */}
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Tiện nghi trang bị
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRoom.amenities.map((a) => (
                      <span
                        key={a}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        <Wifi className="h-3 w-3 text-blue-600" />
                        {a}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Maintenance Status Toggle */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Wrench className="h-4 w-4 text-slate-500" />
                        Trạng thái vận hành phòng
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {effStatus === "maintenance"
                          ? `Phòng đang bảo trì: "${selectedRoom.note || "Đang sửa chữa"}"`
                          : occupants.length > 0
                            ? "Cần chuyển hết sinh viên ra khỏi phòng trước khi chuyển sang chế độ bảo trì."
                            : "Phòng đang hoạt động bình thường. Có thể tạm khóa để bảo trì kỹ thuật."}
                      </p>
                    </div>
                    <Button
                      variant={
                        effStatus === "maintenance" ? "success" : "danger"
                      }
                      size="sm"
                      disabled={
                        effStatus !== "maintenance" && occupants.length > 0
                      }
                      onClick={handleToggleMaintenance}
                    >
                      {effStatus === "maintenance"
                        ? "Mở lại hoạt động"
                        : "Chuyển sang Bảo trì"}
                    </Button>
                  </div>
                  {effStatus !== "maintenance" && occupants.length === 0 && (
                    <input
                      type="text"
                      value={maintenanceNoteInput}
                      onChange={(e) => setMaintenanceNoteInput(e.target.value)}
                      placeholder="Ghi chú lý do bảo trì (VD: Sửa điều hòa, sơn lại tường)..."
                      className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  )}
                </div>

                {/* Current Residents + Transfer Room */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Users className="h-4 w-4 text-blue-600" />
                      Sinh viên đang lưu trú ({occupants.length}/
                      {selectedRoom.capacity})
                    </h3>
                  </div>

                  {occupants.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      Chưa có sinh viên nào trong phòng này.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {occupants.map((st) => {
                        const isTransferring = transferringStudentId === st.id;
                        return (
                          <div
                            key={st.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-900/60"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-blue-800 dark:bg-indigo-950 dark:text-indigo-300 font-medium text-xs">
                                  {st.fullName
                                    .split(" ")
                                    .slice(-2)
                                    .map((w) => w[0])
                                    .join("")
                                    .toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {st.fullName}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {st.studentCode} · {st.className} ·{" "}
                                    {st.phone}
                                  </p>
                                </div>
                              </div>

                              <Button
                                variant={isTransferring ? "ghost" : "outline"}
                                size="sm"
                                icon={
                                  <ArrowRightLeft className="h-3.5 w-3.5" />
                                }
                                onClick={() => {
                                  if (isTransferring) {
                                    setTransferringStudentId(null);
                                    setTransferTargetRoomId("");
                                  } else {
                                    setTransferringStudentId(st.id);
                                    setTransferTargetRoomId(
                                      roomsWithFreeBeds[0]?.id ?? "",
                                    );
                                  }
                                }}
                              >
                                {isTransferring ? "Hủy" : "Chuyển phòng"}
                              </Button>
                            </div>

                            {/* Inline Transfer Selector */}
                            {isTransferring && (
                              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                <select
                                  value={transferTargetRoomId}
                                  onChange={(e) =>
                                    setTransferTargetRoomId(e.target.value)
                                  }
                                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                                >
                                  <option value="">
                                    -- Chọn phòng mới còn giường trống --
                                  </option>
                                  {roomsWithFreeBeds.map((target) => {
                                    const tb = getBuildingById(
                                      target.buildingId,
                                    );
                                    const tFree =
                                      target.capacity -
                                      getRoomOccupants(target.id).length;
                                    return (
                                      <option key={target.id} value={target.id}>
                                        {target.code} ({tb?.code} · Tầng{" "}
                                        {target.floor} · {target.type} người ·
                                        Còn {tFree} giường ·{" "}
                                        {formatCurrency(target.pricePerMonth)})
                                      </option>
                                    );
                                  })}
                                </select>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={!transferTargetRoomId}
                                  onClick={() => handleConfirmTransfer(st.id)}
                                >
                                  Xác nhận chuyển
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Assign Unassigned Student Section */}
                {effStatus !== "maintenance" && freeBeds > 0 && (
                  <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-4">
                    <h3 className="text-sm font-semibold text-indigo-950 dark:text-indigo-200 flex items-center gap-2 mb-2.5">
                      <UserPlus className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                      Xếp sinh viên vào phòng (Còn {freeBeds} giường trống)
                    </h3>
                    {unassignedStudents.length === 0 ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Info className="h-4 w-4 text-blue-600 shrink-0" />
                          Hiện không có sinh viên nào chưa xếp phòng. Bạn có thể
                          thêm sinh viên mới hoặc duyệt đơn đăng ký.
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDetailRoomId(null);
                            setActivePage("students");
                          }}
                        >
                          Đến mục Sinh viên
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <select
                          value={assignStudentId}
                          onChange={(e) => setAssignStudentId(e.target.value)}
                          className="flex-1 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                        >
                          <option value="">
                            -- Chọn sinh viên chưa có phòng --
                          </option>
                          {unassignedStudents.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.studentCode} — {st.fullName} ({st.gender} ·{" "}
                              {st.className})
                            </option>
                          ))}
                        </select>
                        <Button
                          variant="primary"
                          disabled={!assignStudentId}
                          icon={<UserPlus className="h-4 w-4" />}
                          onClick={handleAssignStudent}
                        >
                          Xếp vào phòng
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
      </Modal>

      {/* =================================================================== */}
      {/* ADD BUILDING MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={isAddBuildingOpen}
        onClose={() => setIsAddBuildingOpen(false)}
        title="Thêm tòa nhà KTX mới"
        subtitle="Khởi tạo khu nhà lưu trú mới vào hệ thống quản lý"
        size="md"
      >
        <form onSubmit={handleCreateBuilding} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Mã tòa nhà *
              </label>
              <input
                type="text"
                required
                value={newBuilding.code}
                onChange={(e) =>
                  setNewBuilding({ ...newBuilding, code: e.target.value })
                }
                placeholder="VD: B2"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Phân khu giới tính *
              </label>
              <select
                value={newBuilding.gender}
                onChange={(e) =>
                  setNewBuilding({
                    ...newBuilding,
                    gender: e.target.value as Building["gender"],
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              >
                <option value="Nam">Khu Nam</option>
                <option value="Nữ">Khu Nữ</option>
                <option value="Hỗn hợp">Hỗn hợp (Phân tầng)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tên tòa nhà *
            </label>
            <input
              type="text"
              required
              value={newBuilding.name}
              onChange={(e) =>
                setNewBuilding({ ...newBuilding, name: e.target.value })
              }
              placeholder="VD: Tòa B2 - Khu Sinh viên Quốc tế"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Số tầng *
              </label>
              <input
                type="number"
                min={1}
                max={15}
                required
                value={newBuilding.floors}
                onChange={(e) =>
                  setNewBuilding({
                    ...newBuilding,
                    floors: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Cán bộ quản lý *
              </label>
              <input
                type="text"
                required
                value={newBuilding.managerName}
                onChange={(e) =>
                  setNewBuilding({
                    ...newBuilding,
                    managerName: e.target.value,
                  })
                }
                placeholder="VD: Thầy Lê Văn Minh"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mô tả tiện ích
            </label>
            <textarea
              rows={2}
              value={newBuilding.description}
              onChange={(e) =>
                setNewBuilding({ ...newBuilding, description: e.target.value })
              }
              placeholder="Mô tả vị trí, cơ sở vật chất của tòa nhà..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddBuildingOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<ShieldCheck className="h-4 w-4" />}
            >
              Lưu tòa nhà
            </Button>
          </div>
        </form>
      </Modal>

      {/* =================================================================== */}
      {/* ADD ROOM MODAL */}
      {/* =================================================================== */}
      <Modal
        isOpen={isAddRoomOpen}
        onClose={() => setIsAddRoomOpen(false)}
        title="Thêm phòng nội trú mới"
        subtitle="Cấu hình số giường, đơn giá thuê và trang thiết bị trong phòng"
        size="md"
      >
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tòa nhà *
              </label>
              <select
                required
                value={newRoom.buildingId}
                onChange={(e) =>
                  setNewRoom({ ...newRoom, buildingId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Mã phòng *
              </label>
              <input
                type="text"
                required
                value={newRoom.code}
                onChange={(e) =>
                  setNewRoom({ ...newRoom, code: e.target.value })
                }
                placeholder="VD: A1-405"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tầng *
              </label>
              <input
                type="number"
                min={1}
                max={15}
                required
                value={newRoom.floor}
                onChange={(e) =>
                  setNewRoom({ ...newRoom, floor: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Loại phòng *
              </label>
              <select
                value={newRoom.type}
                onChange={(e) => {
                  const t = Number(e.target.value) as RoomType;
                  setNewRoom({
                    ...newRoom,
                    type: t,
                    pricePerMonth: SUGGESTED_PRICE_BY_TYPE[t],
                  });
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              >
                <option value={4}>4 người (CLC)</option>
                <option value={6}>6 người (Tiêu chuẩn)</option>
                <option value={8}>8 người (Phổ thông)</option>
                <option value={10}>10 người (Tiêu chuẩn)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Giá thuê / tháng *
              </label>
              <input
                type="number"
                min={100000}
                step={50000}
                required
                value={newRoom.pricePerMonth}
                onChange={(e) =>
                  setNewRoom({
                    ...newRoom,
                    pricePerMonth: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Trang thiết bị & Tiện nghi
            </label>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_AMENITIES.map((amenity) => {
                const active = newRoom.amenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors",
                      active
                        ? "bg-blue-700 text-white border-blue-700"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
                    )}
                  >
                    {amenity}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Ghi chú (tùy chọn)
            </label>
            <input
              type="text"
              value={newRoom.note}
              onChange={(e) => setNewRoom({ ...newRoom, note: e.target.value })}
              placeholder="VD: Phòng góc thoáng mát, mới cải tạo..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddRoomOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
            >
              Tạo phòng mới
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default RoomsPage;
