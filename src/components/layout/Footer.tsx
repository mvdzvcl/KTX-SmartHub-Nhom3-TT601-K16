import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import { PROJECT_INFO, TEAM_MEMBERS } from '../../data/teamInfo';
import { CtechLogo } from '../ui/CtechLogo';

export const Footer: React.FC = () => {
  const { setActivePage } = useDorm();

  const leader = TEAM_MEMBERS.find((m) => m.isLeader) ?? TEAM_MEMBERS[0];
  const otherMembers = TEAM_MEMBERS.filter((m) => m.id !== leader?.id);

  return (
    <footer className="no-print mt-auto border-t border-[#111827]/[0.08] bg-[#f5f7fa] px-6 py-5 sm:px-8 dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 text-xs text-[#6b7487] md:flex-row md:items-center dark:text-[#7a8296]">
        <div className="flex items-start gap-3">
          <CtechLogo size="md" className="mt-0.5" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
                {PROJECT_INFO.fullTitle}
              </span>
              <span>·</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                {PROJECT_INFO.schoolShortName} — {PROJECT_INFO.schoolName}
              </span>
              <span>·</span>
              <span className="font-mono">{PROJECT_INFO.academicYear}</span>
            </div>
            <p className="text-xs text-[#4b5565] dark:text-[#a3a9b8]">
              {leader && (
                <>
                  Trưởng nhóm:{' '}
                  <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
                    {leader.name}
                  </span>
                  {' · '}
                </>
              )}
              Thành viên: {otherMembers.map((m) => m.name).join(', ')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActivePage('about')}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:text-[#1d4ed8] dark:text-[#a3a9b8] dark:hover:text-[#eef0f5]"
        >
          <span>Giới thiệu {PROJECT_INFO.groupName}</span>
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>
    </footer>
  );
};
