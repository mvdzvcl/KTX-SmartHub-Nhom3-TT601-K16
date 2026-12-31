import { todayVN } from '../../utils/calendar';
import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarClock,
  Droplets,
  PieChart as PieChartIcon,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { Invoice } from '../../types';
import { cn, formatCurrency, formatDate, formatMonthLabel } from '../../utils/format';
import { AnimatedNumber } from '../motion/MotionPrimitives';
import { AnimatedBorderCard, SpotlightTile } from './StudentFx';

interface StudentBillingInsightsProps {
  studentInvoices: Invoice[];
  occupantsCount: number;
  isDark: boolean;
  onPayInvoice?: (invoiceId: string) => void;
}

const SLICE_COLORS = ['#2563eb', '#f59e0b', '#0ea5e9', '#8b5cf6'];

export const StudentBillingInsights: React.FC<StudentBillingInsightsProps> = ({
  studentInvoices,
  occupantsCount,
  isDark,
}) => {
  const sorted = useMemo(
    () => [...studentInvoices].sort((a, b) => b.month.localeCompare(a.month)),
    [studentInvoices]
  );

  const latest = sorted[0];
  const prev = sorted[1];

  if (!latest) return null;

  const pieData = [
    { name: 'Tiền phòng', value: latest.roomFee, color: SLICE_COLORS[0] },
    { name: 'Tiền điện', value: latest.electricityFee, color: SLICE_COLORS[1] },
    { name: 'Tiền nước', value: latest.waterFee, color: SLICE_COLORS[2] },
    { name: 'Dịch vụ & Wifi', value: latest.serviceFee, color: SLICE_COLORS[3] },
  ];

  const elecDelta = prev ? latest.electricityUsage - prev.electricityUsage : 0;
  const waterDelta = prev ? latest.waterUsage - prev.waterUsage : 0;
  const totalDelta = prev ? latest.totalAmount - prev.totalAmount : 0;

  const divisor = Math.max(1, occupantsCount);
  const personalLatest = Math.round(latest.totalAmount / divisor);

  const daysUntilDue = (() => {
    const due = new Date(latest.dueDate).getTime();
    const now = new Date(todayVN()).getTime();
    if (Number.isNaN(due)) return 7;
    return Math.ceil((due - now) / (1000 * 60 * 60 * 24));
  })();

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left (7 cols): Recharts Donut Cost Breakdown */}
      <AnimatedBorderCard tone="blue" className="xl:col-span-7" innerClassName="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <PieChartIcon className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
            <h3 className="text-base font-semibold text-[#111827] dark:text-white">
              Cơ cấu chi phí {formatMonthLabel(latest.month)}
            </h3>
          </div>
          <span className="rounded-full bg-[#1d4ed8]/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1d4ed8] dark:bg-[#4f7cff]/20 dark:text-[#93b4ff]">
            Chia {divisor} bạn ≈ {formatCurrency(personalLatest)}/người
          </span>
        </div>

        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
          <div className="relative sm:col-span-5 h-[185px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#1a1e28' : '#ffffff',
                    borderColor: isDark ? 'rgba(238,240,245,0.12)' : 'rgba(17,24,39,0.1)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: isDark ? '#eef0f5' : '#111827',
                  }}
                  formatter={(val) => formatCurrency(Number(val ?? 0))}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-medium text-[#6b7487] dark:text-[#7a8296]">
                Tổng kỳ này
              </span>
              <span className="font-mono text-sm font-bold text-[#111827] dark:text-white">
                {formatCurrency(latest.totalAmount)}
              </span>
            </div>
          </div>

          <div className="sm:col-span-7 space-y-2.5">
            {pieData.map((item) => {
              const pct = Math.round((item.value / Math.max(1, latest.totalAmount)) * 100);
              return (
                <motion.div
                  key={item.name}
                  whileHover={{ x: 3 }}
                  className="flex items-center justify-between rounded-xl border border-[#111827]/[0.06] bg-slate-50/90 px-3 py-2 text-xs dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] text-[#6b7487]">{pct}%</span>
                    <span className="font-mono font-semibold text-[#111827] dark:text-white">
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </AnimatedBorderCard>

      {/* Right (5 cols): Month-over-Month Utility Trend & Due Countdown */}
      <SpotlightTile
        className="xl:col-span-5 flex flex-col justify-between p-5 sm:p-6"
        spotlightColor="rgba(16, 185, 129, 0.14)"
      >
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="h-4 w-4 text-emerald-500" />
            <h3 className="text-base font-semibold text-[#111827] dark:text-white">
              So sánh điện nước &amp; Hạn thanh toán
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-amber-400/25 bg-amber-50/60 p-3 dark:bg-amber-950/20">
              <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-300">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Zap className="h-3.5 w-3.5" /> Điện tiêu thụ
                </span>
                {elecDelta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 text-rose-500" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5 text-emerald-500" />
                )}
              </div>
              <p className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white">
                <AnimatedNumber value={latest.electricityUsage} /> kWh
              </p>
              <p className="mt-0.5 text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                {prev
                  ? `${elecDelta >= 0 ? '+' : ''}${elecDelta} kWh so với kỳ trước`
                  : 'Kỳ đầu tiên'}
              </p>
            </div>

            <div className="rounded-xl border border-sky-400/25 bg-sky-50/60 p-3 dark:bg-sky-950/20">
              <div className="flex items-center justify-between text-xs text-sky-700 dark:text-sky-300">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Droplets className="h-3.5 w-3.5" /> Nước sinh hoạt
                </span>
                {waterDelta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 text-rose-500" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5 text-emerald-500" />
                )}
              </div>
              <p className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white">
                <AnimatedNumber value={latest.waterUsage} /> m³
              </p>
              <p className="mt-0.5 text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                {prev
                  ? `${waterDelta >= 0 ? '+' : ''}${waterDelta} m³ so với kỳ trước`
                  : 'Kỳ đầu tiên'}
              </p>
            </div>
          </div>

          {/* Total MoM Delta */}
          {prev && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-[#161a24]">
              <span className="text-[#4b5565] dark:text-[#a3a9b8]">
                Chênh lệch tổng tiền so với {formatMonthLabel(prev.month)}:
              </span>
              <span
                className={cn(
                  'font-mono font-semibold',
                  totalDelta > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                )}
              >
                {totalDelta >= 0 ? '+' : ''}
                {formatCurrency(totalDelta)}
              </span>
            </div>
          )}
        </div>

        {/* Due-Date Countdown Strip */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-[#1d4ed8]/20 bg-gradient-to-r from-[#eff6ff] to-indigo-50/70 px-3.5 py-3 dark:border-[#4f7cff]/25 dark:from-[#13203d] dark:to-[#161b33]">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-5 w-5 text-[#1d4ed8] dark:text-[#7da3ff]" />
            <div className="text-xs">
              <p className="font-semibold text-[#111827] dark:text-white">
                {latest.status === 'paid'
                  ? 'Kỳ này đã thanh toán hoàn tất'
                  : daysUntilDue >= 0
                    ? `Còn ${daysUntilDue} ngày tới hạn đóng`
                    : `Đã quá hạn ${Math.abs(daysUntilDue)} ngày`}
              </p>
              <p className="text-[11px] text-[#6b7487] dark:text-[#94a3b8]">
                Hạn chót: {formatDate(latest.dueDate)} · Mẹo: giữ điều hòa 26°C tiết kiệm ~15% điện
              </p>
            </div>
          </div>
        </div>
      </SpotlightTile>
    </div>
  );
};
