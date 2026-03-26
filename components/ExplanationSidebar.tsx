'use client';

import { useEffect, useRef, useMemo } from 'react';
import { useGameStore } from '@/store/useGameStore';
import type { Explanation } from '@/types/game';

export default function ExplanationSidebar() {
  const { explanations, sidebarOpen, unreadExplanations, toggleSidebar } = useGameStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  // 새 설명 추가 시 자동 스크롤
  useEffect(() => {
    if (sidebarOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [explanations.length, sidebarOpen]);

  // 라운드별 그룹핑
  const groupedByRound = useMemo(() => {
    const groups = new Map<number, Explanation[]>();
    for (const exp of explanations) {
      const existing = groups.get(exp.round) || [];
      existing.push(exp);
      groups.set(exp.round, existing);
    }
    return groups;
  }, [explanations]);

  return (
    <>
      {/* 토글 버튼 + 알림 뱃지 */}
      <button
        onClick={toggleSidebar}
        className="fixed top-4 right-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-foreground/10 text-sm font-medium hover:bg-foreground/20 transition"
      >
        {sidebarOpen ? (
          '✕ 닫기'
        ) : (
          <>
            📋 설명 기록
            {unreadExplanations > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-xs font-bold min-w-[18px] text-center">
                {unreadExplanations}
              </span>
            )}
          </>
        )}
      </button>

      {/* 배경 오버레이 (모바일) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-black/40 lg:hidden"
          onClick={toggleSidebar}
        />
      )}

      {/* 사이드바 */}
      <div
        className={`fixed top-0 right-0 z-20 h-full bg-background border-l border-foreground/10 shadow-lg flex flex-col transition-transform duration-300 ease-in-out w-full max-w-xs sm:w-80 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* 헤더 */}
        <div className="p-4 border-b border-foreground/10 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-sm">설명 기록</h2>
            <p className="text-xs text-foreground/40 mt-0.5">라운드별 설명 타임라인</p>
          </div>
          <button
            onClick={toggleSidebar}
            className="p-1 rounded hover:bg-foreground/10 transition text-foreground/50"
          >
            ✕
          </button>
        </div>

        {/* 설명 목록 */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {explanations.length === 0 ? (
            <p className="text-center text-foreground/30 text-xs py-8">
              아직 설명이 없습니다
            </p>
          ) : (
            Array.from(groupedByRound.entries()).map(([round, exps]) => (
              <div key={round} className="space-y-2">
                {/* 라운드 헤더 */}
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-foreground/10" />
                  <span className="text-xs font-bold text-foreground/50 shrink-0">
                    라운드 {round}
                  </span>
                  <div className="h-px flex-1 bg-foreground/10" />
                </div>

                {/* 턴별 설명 타임라인 */}
                {exps.map((exp, i) => (
                  <div key={`${round}-${i}`} className="flex gap-2">
                    {/* 타임라인 라인 */}
                    <div className="flex flex-col items-center">
                      <div className="w-2 h-2 rounded-full bg-purple-500 shrink-0 mt-1.5" />
                      {i < exps.length - 1 && (
                        <div className="w-0.5 flex-1 bg-foreground/10" />
                      )}
                    </div>

                    {/* 내용 */}
                    <div className="flex-1 pb-3">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-xs">{exp.nickname}</span>
                        <span className="text-xs text-foreground/30">
                          턴 {exp.turnIndex + 1}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/80 leading-relaxed">
                        {exp.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </>
  );
}
