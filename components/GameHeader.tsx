'use client';

import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';

export default function GameHeader() {
  const { round, currentTurn, turnOrder } = useGameStore();
  const { room, myTopic } = useRoomStore();

  const currentPlayer = room?.players.find((p) => p.id === turnOrder[currentTurn]);

  return (
    <div className="p-3 border-b border-foreground/10 space-y-2">
      {/* 라운드/턴 정보 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold">라운드 {round}</span>
          <span className="text-xs text-foreground/50">
            {currentPlayer ? `${currentPlayer.nickname}의 턴` : '대기 중'}
          </span>
        </div>
      </div>

      {/* 내 주제 */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-foreground/50">내 주제:</span>
        <span className="text-sm font-bold">{myTopic}</span>
      </div>

      {/* 턴 순서 인디케이터 */}
      <div className="flex gap-1">
        {turnOrder.map((playerId, i) => {
          const player = room?.players.find((p) => p.id === playerId);
          const isCurrent = i === currentTurn;
          const isDone = i < currentTurn;
          return (
            <div
              key={playerId}
              className={`flex-1 py-1 rounded text-center text-xs font-medium transition ${
                isCurrent
                  ? 'bg-purple-500 text-white'
                  : isDone
                  ? 'bg-green-500/20 text-green-600'
                  : 'bg-foreground/5 text-foreground/40'
              }`}
            >
              {player?.nickname?.slice(0, 3) || '?'}
            </div>
          );
        })}
      </div>
    </div>
  );
}
