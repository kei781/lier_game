'use client';

import { useState } from 'react';
import { getSocket } from '@/lib/socket';
import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';

export default function SuspectVoteUI() {
  const [voted, setVoted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { voteStatus, voteTimeLeft } = useGameStore();
  const { room, myPlayerId } = useRoomStore();

  const handleVote = () => {
    if (!selectedId) return;
    const socket = getSocket();
    socket.emit('vote_suspect', { targetId: selectedId }, (res: { success: boolean; error?: string }) => {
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
          <h2 className="text-2xl font-bold">🔍 라이어 지목</h2>
          <p className="text-foreground/50">라이어라고 생각하는 사람을 선택하세요!</p>
        </div>

        {/* 타이머 */}
        <div className={`text-4xl font-bold tabular-nums ${voteTimeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-foreground'}`}>
          {voteTimeLeft}초
        </div>

        {/* 투표 현황 */}
        <div className="text-sm text-foreground/50">
          {voteStatus ? `${voteStatus.votedCount} / ${voteStatus.totalPlayers}명 투표 완료` : '투표 대기 중...'}
        </div>

        {!voted && !myVote ? (
          <>
            {/* 플레이어 선택 목록 */}
            <div className="space-y-2">
              {room?.players.map((player) => (
                <button
                  key={player.id}
                  onClick={() => setSelectedId(player.id)}
                  className={`w-full px-4 py-3 rounded-xl border-2 text-left font-medium transition ${
                    selectedId === player.id
                      ? 'border-red-500 bg-red-500/10 text-red-600'
                      : 'border-foreground/10 hover:border-foreground/30 text-foreground'
                  }`}
                >
                  <span>{player.nickname}</span>
                  {player.id === myPlayerId && (
                    <span className="ml-2 text-xs text-foreground/40">(나)</span>
                  )}
                  {selectedId === player.id && (
                    <span className="float-right text-red-500">👆 선택됨</span>
                  )}
                </button>
              ))}
            </div>

            {/* 투표 확인 버튼 */}
            <button
              onClick={handleVote}
              disabled={!selectedId}
              className="w-full py-4 rounded-xl bg-red-600 text-white font-bold text-lg hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              투표하기
            </button>
          </>
        ) : (
          <div className="py-4 rounded-xl bg-foreground/5 border border-foreground/10">
            <p className="text-foreground/60 font-medium">✅ 투표 완료!</p>
            <p className="text-sm text-foreground/40 mt-1">다른 플레이어를 기다리는 중...</p>
          </div>
        )}
      </div>
    </div>
  );
}
