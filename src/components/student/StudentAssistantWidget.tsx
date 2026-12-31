import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import type { PageId } from '../../types';
import { cn, formatCurrency, formatDate } from '../../utils/format';
import Magnet from '../reactbits/Magnet';
import ShinyText from '../reactbits/ShinyText';
import SignalOrb from '../reactbits/SignalOrb';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  actionLabel?: string;
  actionPage?: PageId;
}

const QUICK_PROMPTS = [
  'Tháng này nợ bao nhiêu?',
  'Phòng mình có những ai?',
  'Mấy giờ đóng cổng KTX?',
  'Giá điện nước & Wifi?',
  'Tình trạng sửa chữa & phiếu cổng',
];

export const StudentAssistantWidget: React.FC = () => {
  const {
    user,
    currentStudent,
    contracts,
    invoices,
    maintenanceRequests,
    passRequests,
    setActivePage,
    getRoomById,
    getBuildingById,
    getRoomOccupants,
  } = useDorm();

  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    const toggle = () => setIsOpen(open => !open);
    window.addEventListener('ktx:assistant', toggle);
    return () => window.removeEventListener('ktx:assistant', toggle);
  }, []);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const replyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    };
  }, []);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Xin chào! Mình là Trợ lý ảo KTX SmartHub 24/7. Bạn có thể hỏi nhanh về hóa đơn, chia tiền phòng, giờ đóng cổng 23:00, bạn cùng phòng hoặc phiếu xin về muộn nhé!',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typing, isOpen]);

  if (user?.role !== 'student') return null;

  const buildSmartReply = (rawQuery: string): Omit<ChatMessage, 'id' | 'sender'> => {
    const q = rawQuery.toLowerCase();
    const myRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;
    const myBuilding = myRoom ? getBuildingById(myRoom.buildingId) : undefined;
    const occupants = myRoom ? getRoomOccupants(myRoom.id) : [];
    const roomInvoices = myRoom
      ? invoices
          .filter((i) => i.roomId === myRoom.id)
          .sort((a, b) => b.month.localeCompare(a.month))
      : [];
    const unpaid = roomInvoices.filter((i) => i.status !== 'paid');
    const debt = unpaid.reduce((s, i) => s + i.totalAmount, 0);
    const share = Math.round(debt / Math.max(1, myRoom?.occupiedCount ?? occupants.length));

    const myContract = currentStudent
      ? contracts.find((c) => c.studentId === currentStudent.id && c.status !== 'terminated')
      : undefined;

    const myOpenMaint = currentStudent
      ? maintenanceRequests.filter(
          (m) =>
            (m.studentId === currentStudent.id || m.roomId === currentStudent.roomId) &&
            m.status !== 'resolved'
        )
      : [];

    const myPasses = currentStudent
      ? passRequests.filter((p) => p.studentId === currentStudent.id)
      : [];

    if (q.includes('nợ') || q.includes('tiền') || q.includes('hóa đơn') || q.includes('qr')) {
      if (debt > 0) {
        return {
          text: `Phòng ${myRoom?.code ?? ''} hiện còn ${unpaid.length} hóa đơn chưa đóng với tổng ${formatCurrency(debt)} (chia đều ${occupants.length} người ≈ ${formatCurrency(share)}/bạn). Hạn đóng gần nhất: ${formatDate(unpaid[0].dueDate)}.`,
          actionLabel: 'Mở cổng thanh toán VietQR',
          actionPage: 'billing',
        };
      }
      return {
        text: `Tuyệt vời! Phòng ${myRoom?.code ?? ''} hiện không còn công nợ hóa đơn nào tồn đọng.`,
        actionLabel: 'Xem lịch sử hóa đơn',
        actionPage: 'billing',
      };
    }

    if (q.includes('phòng') || q.includes('bạn') || q.includes('ai')) {
      const names = occupants.map((s) => `${s.fullName} (${s.className})`).join(', ');
      return {
        text: myRoom
          ? `Bạn đang ở Phòng ${myRoom.code} (${myBuilding?.name ?? ''}, Tầng ${myRoom.floor}) — loại ${myRoom.type} giường, hiện có ${occupants.length}/${myRoom.capacity} bạn: ${names}.`
          : 'Bạn hiện chưa được xếp phòng nội trú. Hãy gửi đơn đăng ký để Ban quản lý hỗ trợ nhé!',
        actionLabel: 'Xem sơ đồ phòng & bạn ở',
        actionPage: 'rooms',
      };
    }

    if (q.includes('cổng') || q.includes('giờ') || q.includes('muộn') || q.includes('khách')) {
      return {
        text: `Giờ giới nghiêm KTX là 23:00 – 05:00 hàng ngày. Nếu có lịch học/làm thêm về sau 23:00 hoặc có phụ huynh lên thăm, bạn hãy tạo Phiếu điện tử (hiện bạn có ${myPasses.length} phiếu) để bảo vệ quét mã QR qua cổng nhé!`,
        actionLabel: 'Mở mục Xin về muộn / Khách thăm',
        actionPage: 'operations',
      };
    }

    if (q.includes('điện') || q.includes('nước') || q.includes('wifi') || q.includes('giá')) {
      return {
        text: `Đơn giá KTX hiện hành: Điện 3.500 đ/kWh · Nước 15.000 đ/m³ · Dịch vụ & Wifi 6 tốc độ cao: 120.000 đ/phòng/tháng. Hotline kỹ thuật mạng: 024 3868 6016.`,
        actionLabel: 'Xem chi tiết hóa đơn',
        actionPage: 'billing',
      };
    }

    if (q.includes('sửa') || q.includes('hỏng') || q.includes('phiếu') || q.includes('bảo trì')) {
      return {
        text: `Phòng bạn đang có ${myOpenMaint.length} yêu cầu sửa chữa chưa hoàn tất và ${myPasses.length} phiếu ra vào/khách thăm (${myPasses.filter((p) => p.status === 'approved').length} đã duyệt).`,
        actionLabel: 'Theo dõi tiến độ ngay',
        actionPage: 'operations',
      };
    }

    if (q.includes('hợp đồng') || q.includes('gia hạn') || q.includes('hạn')) {
      return {
        text: myContract
          ? `Hợp đồng ${myContract.contractCode} của bạn có hiệu lực từ ${formatDate(myContract.startDate)} đến ${formatDate(myContract.endDate)}, tiền cọc ${formatCurrency(myContract.deposit)}.`
          : 'Chưa tìm thấy hợp đồng nội trú đang hiệu lực.',
        actionLabel: 'Xem hồ sơ & hợp đồng',
        actionPage: 'students',
      };
    }

    return {
      text: `Mình đã ghi nhận câu hỏi "${rawQuery}". Bạn có thể chọn nhanh các chủ đề như công nợ VietQR, bạn cùng phòng, giờ đóng cổng 23:00, sửa chữa CSVC hoặc phiếu xin về muộn nhé!`,
      actionLabel: 'Về Tổng quan Sinh viên',
      actionPage: 'dashboard',
    };
  };

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    replyTimerRef.current = window.setTimeout(() => {
      const reply = buildSmartReply(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          ...reply,
        },
      ]);
      setTyping(false);
    }, 420);
  };

  return (
    <div className="fixed bottom-[90px] right-1 z-40 flex flex-col items-end md:bottom-5 md:right-5">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="mb-3 flex h-[440px] max-h-[68vh] w-[356px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#1d4ed8]/25 bg-white shadow-[0_24px_60px_-14px_rgba(15,23,42,0.38)] dark:border-[#4f7cff]/30 dark:bg-[#11141c] md:h-[480px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-gradient-to-r from-[#0e1f4c] via-[#1d4ed8] to-[#2563eb] px-4 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#071433]/65 ring-1 ring-sky-300/35">
                  {isMobile ? (
                    <span className="h-6 w-6 rounded-full bg-[radial-gradient(circle_at_30%_30%,#e0f2fe,#38bdf8_55%,#1d4ed8)] shadow-[0_0_14px_#38bdf8]" />
                  ) : (
                    <SignalOrb
                      size={32}
                      state={typing ? 'thinking' : 'listening'}
                      color="#38bdf8"
                      highlight="#e0f2fe"
                      followPointer
                    />
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#1d4ed8] bg-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-medium leading-tight">Trợ lý ảo KTX 24/7</p>
                  <p className="text-[11px] text-sky-200">
                    Đọc dữ liệu trực tiếp · Phòng {currentStudent?.roomId ? getRoomById(currentStudent.roomId)?.code : 'KTX'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng trợ lý KTX"
                className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto bg-[#f8fafc] p-3.5 dark:bg-[#0b0d14]"
            >
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.24 }}
                  className={cn(
                    'flex flex-col',
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs',
                      msg.sender === 'user'
                        ? 'rounded-br-sm bg-[#1d4ed8] text-white'
                        : 'rounded-bl-sm border border-[#111827]/[0.07] bg-white text-[#111827] dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24] dark:text-[#eef0f5]'
                    )}
                  >
                    <p>{msg.text}</p>
                    {msg.actionLabel && msg.actionPage && (
                      <button
                        type="button"
                        onClick={() => {
                          setActivePage(msg.actionPage!);
                          setIsOpen(false);
                        }}
                        className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#1d4ed8]/10 px-2.5 py-1 text-[11px] font-medium text-[#1d4ed8] transition-colors hover:bg-[#1d4ed8]/20 dark:bg-[#4f7cff]/20 dark:text-[#93b4ff]"
                      >
                        <span>{msg.actionLabel}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}

              {typing && (
                <div className="flex items-center gap-1.5 rounded-2xl border border-[#111827]/[0.06] bg-white px-3.5 py-2.5 w-fit dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      animate={{ y: [0, -4, 0] }}
                      transition={{ duration: 0.6, delay: i * 0.14, repeat: Infinity }}
                      className="h-1.5 w-1.5 rounded-full bg-[#1d4ed8] dark:bg-[#7da3ff]"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Quick Suggestion Chips */}
            <div className="flex gap-1.5 overflow-x-auto border-t border-[#111827]/[0.06] bg-white px-3 py-2 dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c]">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="shrink-0 rounded-full border border-[#1d4ed8]/20 bg-[#eff6ff] px-2.5 py-1 text-[11px] font-medium text-[#1d4ed8] transition-colors hover:bg-[#dbeafe] dark:border-[#4f7cff]/30 dark:bg-[#1a243d] dark:text-[#93b4ff]"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-[#111827]/[0.08] bg-white p-2.5 dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Hỏi về công nợ, phòng, giờ đóng cổng..."
                className="flex-1 rounded-xl border border-[#111827]/[0.10] bg-[#f8fafc] px-3 py-2 text-xs text-[#111827] outline-none focus:border-[#1d4ed8] focus:bg-white dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24] dark:text-[#eef0f5]"
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                aria-label="Gửi tin nhắn"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1d4ed8] text-white shadow-sm hover:bg-[#1e40af]"
              >
                <Send className="h-4 w-4" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Trigger Pill — Compact zero-WebGL orb on mobile, full Magnet + SignalOrb on desktop */}
      <Magnet disabled={isMobile} padding={52} magnetStrength={2.8} tilt={5} scale={1.03}>
        <motion.button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          whileTap={{ scale: 0.95 }}
          aria-label={isOpen ? 'Thu gọn trợ lý KTX' : 'Mở Trợ lý KTX 24/7'}
          className="group relative hidden md:flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0e1f4c] via-[#1d4ed8] to-[#0284c7] p-2 sm:py-2 sm:pl-2.5 sm:pr-4 text-sm font-semibold text-white shadow-[0_14px_34px_-8px_rgba(37,99,235,0.78)] ring-2 ring-sky-300/35"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#061029]/60">
            {isOpen ? (
              <X className="h-4 w-4 text-sky-200" />
            ) : isMobile ? (
              <span className="h-5 w-5 rounded-full bg-[radial-gradient(circle_at_30%_30%,#ffffff,#38bdf8_55%,#1d4ed8)] shadow-[0_0_10px_#38bdf8]" />
            ) : (
              <SignalOrb
                size={26}
                state={typing ? 'thinking' : 'idle'}
                color="#38bdf8"
                highlight="#ffffff"
                followPointer
              />
            )}
          </span>
          <span className="relative hidden items-center gap-1.5 sm:inline-flex">
            {isOpen ? (
              'Thu gọn'
            ) : (
              <ShinyText
                text="Trợ lý KTX 24/7"
                color="#e0f2fe"
                shineColor="#ffffff"
                speed={2.6}
              />
            )}
            {!isOpen && <Sparkles className="h-3.5 w-3.5 text-amber-300" />}
          </span>
        </motion.button>
      </Magnet>
    </div>
  );
};
