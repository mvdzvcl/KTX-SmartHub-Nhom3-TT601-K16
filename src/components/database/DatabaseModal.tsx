import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Table2,
  Unplug,
  UploadCloud,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useDorm } from "../../context/DormContext";
import {
  getSupabaseConfig,
  isLikelyServiceRoleKey,
  isValidSupabaseUrl,
} from "../../lib/supabaseClient";
import {
  SUPABASE_SCHEMA_SQL,
  SUPABASE_TABLES,
} from "../../services/dormRepository";
import { cn, formatDateTime } from "../../utils/format";
import { EASE_UNSLOP, SlidingTabs } from "../motion/MotionPrimitives";
import { Badge, Button, Modal } from "../ui";

type ModalTab = "connect" | "schema" | "compare";

export const DatabaseModal: React.FC = () => {
  const {
    user,
    isDatabaseModalOpen,
    closeDatabaseModal,
    dbStatus,
    dbMode,
    dbSource,
    dbUrl,
    dbError,
    lastSyncedAt,
    connectSupabase,
    disconnectSupabase,
    pullFromSupabase,
    seedToSupabase,
    addToast,
  } = useDorm();

  const isAdmin = user?.role === "admin";
  const copyTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<ModalTab>("connect");
  const [urlInput, setUrlInput] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    message: string;
    missingSchema?: boolean;
    needsSeed?: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isDatabaseModalOpen || !isAdmin) {
      setKeyInput("");
      setShowKey(false);
      return;
    }
    const cfg = getSupabaseConfig();
    setUrlInput(cfg.url);
    setKeyInput(cfg.anonKey);
    setFeedback(null);
  }, [isDatabaseModalOpen, isAdmin]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!isAdmin) {
      setFeedback({
        type: "error",
        message: "Chỉ Ban Quản lý KTX mới có quyền cấu hình Cơ sở dữ liệu.",
      });
      return;
    }

    if (!urlInput.trim() || !keyInput.trim()) {
      setFeedback({
        type: "error",
        message:
          "Vui lòng nhập đầy đủ Project URL và Anon Key từ Supabase Dashboard.",
      });
      return;
    }

    if (!isValidSupabaseUrl(urlInput)) {
      setFeedback({
        type: "error",
        message:
          "Project URL không hợp lệ. Chỉ chấp nhận https://... (hoặc http://localhost khi phát triển cục bộ).",
      });
      return;
    }

    if (isLikelyServiceRoleKey(keyInput)) {
      setFeedback({
        type: "error",
        message:
          "Không được nhập khóa đặc quyền (service_role / secret key) vào trình duyệt. Hãy chỉ dùng Anon / Publishable Key.",
      });
      return;
    }

    setIsTesting(true);
    try {
      const res = await connectSupabase(urlInput, keyInput);
      if (!res.ok) {
        setFeedback({
          type: res.missingSchema ? "warning" : "error",
          message: res.error ?? "Kết nối tới Supabase thất bại.",
          missingSchema: res.missingSchema,
        });
      } else if (!res.hasData) {
        setFeedback({
          type: "warning",
          message:
            'Đã kết nối tới Supabase PostgreSQL. Các bảng hiện đang trống — bấm "Đẩy dữ liệu mẫu lên Supabase" bên dưới để nạp dữ liệu ban đầu',
          needsSeed: true,
        });
      } else {
        setFeedback({
          type: "success",
          message: `Đã kết nối thành công tới Supabase PostgreSQL (${res.buildingsCount ?? 0} tòa nhà đang đồng bộ trực tuyến).`,
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleSeed = async (useFreshDemo = false) => {
    setIsSeeding(true);
    setFeedback(null);
    try {
      const ok = await seedToSupabase(useFreshDemo);
      if (ok) {
        setFeedback({
          type: "success",
          message: `Đã nạp toàn bộ ${SUPABASE_TABLES.length} bảng dữ liệu mẫu tiếng Việt lên Supabase PostgreSQL`,
        });
      }
    } finally {
      setIsSeeding(false);
    }
  };

  const handlePull = async () => {
    setIsPulling(true);
    setFeedback(null);
    try {
      const ok = await pullFromSupabase();
      if (ok) {
        setFeedback({
          type: "success",
          message:
            "Đã đồng bộ dữ liệu mới nhất từ Supabase Cloud về trình duyệt.",
        });
      }
    } finally {
      setIsPulling(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      addToast({
        type: "success",
        title: "Đã sao chép SQL Schema",
        message: "Mở Supabase → SQL Editor → Dán và bấm Run.",
      });
      window.clearTimeout(copyTimerRef.current ?? undefined);
      copyTimerRef.current = window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      addToast({
        type: "warning",
        title: "Không thể tự động sao chép",
        message: "Bạn có thể bôi đen và copy trực tiếp từ khung SQL bên dưới.",
      });
    }
  };

  const statusBadge = () => {
    if (dbStatus === "connected") {
      return (
        <Badge variant="success" dot>
          Supabase Live
        </Badge>
      );
    }
    if (dbStatus === "syncing" || dbStatus === "connecting") {
      return (
        <Badge variant="indigo" dot>
          Đang đồng bộ...
        </Badge>
      );
    }
    if (dbStatus === "error") {
      return (
        <Badge variant="danger" dot>
          Lỗi kết nối Cloud
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" dot>
        LocalStorage Demo
      </Badge>
    );
  };

  return (
    <Modal
      isOpen={isDatabaseModalOpen}
      onClose={closeDatabaseModal}
      title="Kết nối Cơ sở dữ liệu (Supabase PostgreSQL)"
      subtitle="Hoạt động tức thì với LocalStorage và hỗ trợ đồng bộ Cloud thời gian thực với Supabase"
      size="lg"
    >
      {!isAdmin ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="text-sm font-semibold">Yêu cầu quyền Quản trị viên</p>
            <p className="leading-relaxed">
              Chỉ tài khoản Ban Quản lý KTX đã xác thực mới có thể xem hoặc thay đổi cấu hình kết nối Cơ sở dữ liệu.
            </p>
          </div>
        </div>
      ) : (
      <div className="space-y-5">
        {/* Live Connection Banner */}
        <div
          className={cn(
            "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between",
            dbMode === "supabase"
              ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10"
              : "border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/50",
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                dbMode === "supabase"
                  ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/25"
                  : "bg-blue-700 text-white shadow-sm shadow-blue-700/25",
              )}
            >
              {dbMode === "supabase" ? (
                <Cloud className="h-5 w-5" />
              ) : (
                <HardDrive className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {dbMode === "supabase"
                    ? "Đang lưu trữ trên Supabase PostgreSQL"
                    : "Đang dùng chế độ LocalStorage (Offline Demo)"}
                </p>
                {statusBadge()}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {dbMode === "supabase" ? (
                  <>
                    Nguồn:{" "}
                    <span className="font-semibold">
                      {dbSource === "env" ? "File .env" : "Cấu hình trực tiếp"}
                    </span>
                    {dbUrl && (
                      <span className="ml-1.5 font-mono text-[11px]">
                        ({dbUrl})
                      </span>
                    )}
                    {lastSyncedAt && (
                      <span className="block text-[11px] text-emerald-700 dark:text-emerald-300">
                        Đồng bộ lần cuối: {formatDateTime(lastSyncedAt)}
                      </span>
                    )}
                  </>
                ) : (
                  "Mọi thao tác thêm/sửa/xóa đang được lưu bền vững trong trình duyệt. Nhập thông tin Supabase bên dưới để chuyển sang CSDL đám mây."
                )}
              </p>
            </div>
          </div>

          {dbMode === "supabase" && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={
                  isPulling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )
                }
                disabled={isPulling || isSeeding}
                onClick={handlePull}
              >
                Tải từ Cloud
              </Button>
              {dbSource === "runtime" && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Unplug className="h-3.5 w-3.5" />}
                  onClick={disconnectSupabase}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  Ngắt kết nối
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <SlidingTabs
          layoutId="db-modal-tab"
          activeTab={activeTab}
          onChange={setActiveTab}
          className="w-full"
          tabs={[
            {
              id: "connect",
              label: "Kết nối Supabase",
              icon: <Database className="h-3.5 w-3.5" />,
            },
            {
              id: "schema",
              label: `SQL Schema (${SUPABASE_TABLES.length} bảng)`,
              icon: <Table2 className="h-3.5 w-3.5" />,
            },
            {
              id: "compare",
              label: "Supabase vs XAMPP",
              icon: <ShieldCheck className="h-3.5 w-3.5" />,
            },
          ]}
        />

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_UNSLOP }}
          >
            {/* TAB 1: CONNECT */}
            {activeTab === "connect" && (
              <div className="space-y-4">
                <form onSubmit={handleConnect} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="supabase-url"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Supabase Project URL
                    </label>
                    <input
                      id="supabase-url"
                      type="url"
                      autoComplete="off"
                      spellCheck={false}
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://xxxxxxxxxxxx.supabase.co"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="supabase-key"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Supabase Anon / Publishable Key
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Supabase Dashboard → Project Settings → API
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        id="supabase-key"
                        type={showKey ? "text" : "password"}
                        autoComplete="off"
                        spellCheck={false}
                        value={keyInput}
                        onChange={(e) => setKeyInput(e.target.value)}
                        placeholder="sb_publishable_... hoặc anon key (JWT)"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        aria-label={showKey ? "Ẩn khóa" : "Hiện khóa"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {(feedback || dbError) && (
                    <div
                      className={cn(
                        "flex items-start gap-2.5 rounded-xl border p-3 text-xs",
                        feedback?.type === "success"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                          : feedback?.type === "warning"
                            ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                            : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200",
                      )}
                    >
                      {feedback?.type === "success" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div className="space-y-2">
                        <p className="leading-relaxed">
                          {feedback?.message ?? dbError}
                        </p>
                        {feedback?.missingSchema && (
                          <button
                            type="button"
                            onClick={() => setActiveTab("schema")}
                            className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
                          >
                            Mở tab SQL Schema để sao chép lệnh tạo {SUPABASE_TABLES.length} bảng →
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={isTesting || isSeeding}
                        icon={
                          isTesting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Cloud className="h-4 w-4" />
                          )
                        }
                      >
                        {isTesting
                          ? "Đang kiểm tra..."
                          : "Kiểm tra & Kết nối Supabase"}
                      </Button>

                      {dbMode === "supabase" && (
                        <Button
                          type="button"
                          variant="success"
                          disabled={isSeeding || isTesting}
                          icon={
                            isSeeding ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <UploadCloud className="h-4 w-4" />
                            )
                          }
                          onClick={() => handleSeed(false)}
                        >
                          {isSeeding
                            ? "Đang đẩy dữ liệu..."
                            : "Đẩy dữ liệu mẫu lên Supabase"}
                        </Button>
                      )}
                    </div>

                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Hoặc điền vào file{" "}
                      <code className="font-mono font-semibold">.env</code> (xem{" "}
                      <code className="font-mono">.env.example</code>)
                    </span>
                  </div>
                </form>

                {/* Quick 3-step guide */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Quy trình kết nối thực tế trong 3 bước (khoảng 2 phút):
                  </p>
                  <ol className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <li>
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Bước 1:
                      </span>{" "}
                      Tạo dự án miễn phí tại <strong>supabase.com</strong> → mở
                      mục <strong>SQL Editor</strong>.
                    </li>
                    <li>
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Bước 2:
                      </span>{" "}
                      Chuyển sang tab <strong>SQL Schema ({SUPABASE_TABLES.length} bảng)</strong>, bấm{" "}
                      <em>Sao chép SQL</em> → dán vào SQL Editor rồi bấm{" "}
                      <strong>Run</strong>.
                    </li>
                    <li>
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Bước 3:
                      </span>{" "}
                      Dán <strong>Project URL</strong> &amp;{" "}
                      <strong>Anon Key</strong> ở trên rồi bấm{" "}
                      <strong>Kiểm tra &amp; Kết nối</strong> → bấm{" "}
                      <strong>Đẩy dữ liệu mẫu lên Supabase</strong>.
                    </li>
                  </ol>
                </div>
              </div>
            )}

            {/* TAB 2: SQL SCHEMA */}
            {activeTab === "schema" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {SUPABASE_TABLES.map((tbl) => (
                      <span
                        key={tbl}
                        className="rounded-md border border-indigo-200/70 bg-indigo-50/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-800 dark:border-blue-600/30 dark:bg-blue-600/15 dark:text-indigo-300"
                      >
                        {tbl}
                      </span>
                    ))}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={
                      copiedSql ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={handleCopySql}
                  >
                    {copiedSql ? "Đã sao chép SQL" : "Sao chép SQL"}
                  </Button>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-700">
                  <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] font-mono text-slate-400">
                    <span>
                      supabase/schema.sql · PostgreSQL 15+ · {SUPABASE_TABLES.length} tables + admin_users + Indexes
                      + RLS
                    </span>
                    <span>{SUPABASE_SCHEMA_SQL.split("\n").length} dòng</span>
                  </div>
                  <pre className="max-h-72 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">
                    {SUPABASE_SCHEMA_SQL}
                  </pre>
                </div>
              </div>
            )}

            {/* TAB 3: SUPABASE VS XAMPP */}
            {activeTab === "compare" && (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f5f7fa] text-xs font-medium text-[#6b7487] dark:bg-[#0b0d14] dark:text-[#7a8296]">
                      <tr>
                        <th className="px-3.5 py-2.5">Tiêu chí</th>
                        <th className="px-3.5 py-2.5 text-emerald-700 dark:text-emerald-400">
                          Supabase (PostgreSQL) — Khuyên dùng
                        </th>
                        <th className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          XAMPP (MySQL + Apache)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 bg-white dark:divide-slate-800 dark:bg-slate-900">
                      <tr>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                          Kiến trúc với React
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          Kết nối trực tiếp qua SDK{" "}
                          <code>@supabase/supabase-js</code> (tự sinh REST API),
                          không cần tự viết backend PHP/Express.
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          React không gọi thẳng MySQL được — bắt buộc viết thêm
                          Backend API (Node/Express hoặc PHP) làm trung gian.
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                          Demo &amp; Báo cáo nhóm
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          Chạy trên Cloud miễn phí, triển khai lên
                          Vercel/Netlify là cả nhóm &amp; giảng viên truy cập
                          chung 1 dữ liệu thật.
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          Chỉ chạy cục bộ (<code>localhost</code>), mang máy
                          khác đi báo cáo phải cài XAMPP và import lại file{" "}
                          <code>.sql</code>.
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                          Bảo mật &amp; Tính năng
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          Tích hợp sẵn PostgreSQL, Auth, Row Level Security
                          (RLS), Realtime và Storage lưu ảnh sự cố/hồ sơ.
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          Chỉ cung cấp MySQL + phpMyAdmin; phải tự code toàn bộ
                          JWT Auth, phân quyền và upload file.
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                          Khi nào nên chọn?
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-emerald-700 dark:text-emerald-300">
                          Đồ án React/TypeScript hiện đại, cần giao diện chuyên
                          nghiệp, triển khai nhanh và chấm điểm cao.
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                          Chỉ khi giảng viên yêu cầu bắt buộc chạy offline hoàn
                          toàn bằng PHP thuần / phpMyAdmin.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3.5 text-xs text-indigo-900 dark:border-blue-600/30 dark:bg-blue-600/10 dark:text-indigo-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                  <p className="leading-relaxed">
                    <strong>Kiến trúc lai (Hybrid) của KTX SmartHub:</strong>{" "}
                    Ứng dụng đã tích hợp sẵn{" "}
                    <strong>Supabase PostgreSQL</strong> kèm lớp dự phòng{" "}
                    <strong>LocalStorage</strong> — khi có kết nối mạng sẽ đồng
                    bộ Cloud thực tế, còn nếu phòng chấm đồ án mất Wifi vẫn demo
                    trơn tru 100%.
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      )}
    </Modal>
  );
};
