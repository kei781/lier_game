'use client';

import { useState } from 'react';
import { getSocket } from '@/lib/socket';
import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';

export default function LiarGuessUI() {
  const [guess, setGuess] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const { voteTimeLeft } = useGameStore();
  const { isLiar } = useRoomStore();

  const handleSubmit = () => {
    if (!guess.trim()) return;
    const socket = getSocket();
    socket.emit('liar_guess', { guess: guess.trim() }, (res: { success: boolean; error?: string }) => {
      if (res.success) {
        setSubmitted(true);
      } else {
        alert(res.error || '제출 실패');
      }
    });
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">🎯 라이어의 마지막 기회!</h2>
          <p className="text-foreground/50">
            {isLiar
              ? '진짜 주제를 맞추면 역전 승리!'
              : '라이어가 정답을 맞추는 중입니다...'}
          </p>
        </div>

        {/* 타이머 */}
        <div className={`text-4xl font-bold tabular-nums ${voteTimeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-foreground'}`}>
          {voteTimeLeft}초
        </div>

        {isLiar ? (
          !submitted ? (
            <div className="space-y-4">
              <input
                type="text"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                placeholder="진짜 주제를 입력하세요..."
                className="w-full px-4 py-3 rounded-xl border-2 border-foreground/20 bg-background text-foreground text-center text-lg font-bold focus:outline-none focus:border-purple-500"
                autoFocus
              />
              <button
                onClick={handleSubmit}
                disabled={!guess.trim()}
                className="w-full py-4 rounded-xl bg-purple-600 text-white font-bold text-lg hover:bg-purple-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                정답 제출
              </button>
            </div>
          ) : (
            <div className="py-4 rounded-xl bg-purple-500/10 border border-purple-500/20">
              <p className="text-purple-500 font-bold">✅ 정답 제출 완료!</p>
              <p className="text-sm text-foreground/40 mt-1">결과를 확인하는 중...</p>
            </div>
          )
        ) : (
          <div className="py-8">
            <div className="animate-pulse">
              <p className="text-xl font-bold text-foreground/60">⏳ 대기 중...</p>
              <p className="text-sm text-foreground/40 mt-2">라이어가 정답을 맞추고 있습니다</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
