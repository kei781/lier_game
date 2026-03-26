'use client';

import { useState } from 'react';
import { getSocket } from '@/lib/socket';
import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';

export default function ExtendVoteUI() {
  const [voted, setVoted] = useState(false);
  const { voteStatus, voteTimeLeft } = useGameStore();
  const { room, myPlayerId } = useRoomStore();

  const handleVote = (vote: 'extend' | 'end') => {
    const socket = getSocket();
    socket.emit('vote_extend', { vote }, (res: { success: boolean; error?: string }) => {
      if (res.success) {
        setVoted(true);
      } else {
        alert(res.error || '투표 실패');
      }
    });
  };

  const myVote = voteStatus?.votes?.[myPlayerId || ''];

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">연장 투표</h2>
          <p className="text-foreground/50">턴을 연장할까요, 아니면 투표로 넘어갈까요?</p>
        </div>

        {/* 타이머 */}
        <div className="flex items-center justify-center">
          <div className={`text-4xl font-bold tabular-nums ${voteTimeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-foreground'}`}>
            {voteTimeLeft}초
          </div>
        </div>

        {/* 투표 현황 */}
        <div className="text-sm text-foreground/50">
          {voteStatus ? `${voteStatus.votedCount} / ${voteStatus.totalPlayers}명 투표 완료` : '투표 대기 중...'}
        </div>

        {/* 투표 버튼 */}
        {!voted && !myVote ? (
          <div className="flex gap-3">
            <button
              onClick={() => handleVote('extend')}
              className="flex-1 py-4 rounded-xl bg-blue-600 text-white font-bold text-lg hover:bg-blue-700 transition"
            >
              🔄 연장
            </button>
            <button
              onClick={() => handleVote('end')}
              className="flex-1 py-4 rounded-xl bg-orange-600 text-white font-bold text-lg hover:bg-orange-700 transition"
            >
              🗳️ 투표하기
            </button>
          </div>
        ) : (
          <div className="py-4 rounded-xl bg-foreground/5 border border-foreground/10">
            <p className="text-foreground/60 font-medium">
              ✅ 투표 완료! ({myVote === 'extend' ? '연장' : '투표하기'})
            </p>
            <p className="text-sm text-foreground/40 mt-1">다른 플레이어를 기다리는 중...</p>
          </div>
        )}

        {/* 참가자 투표 상태 */}
        <div className="grid grid-cols-2 gap-2">
          {room?.players.map((player) => {
            const hasVoted = voteStatus?.votes?.[player.id];
            return (
              <div
                key={player.id}
                className={`px-3 py-2 rounded-lg text-sm font-medium ${
                  hasVoted
                    ? 'bg-green-500/10 text-green-600 border border-green-500/20'
                    : 'bg-foreground/5 text-foreground/40 border border-foreground/10'
                }`}
              >
                {player.nickname} {hasVoted ? '✓' : '...'}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
