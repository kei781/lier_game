'use client';

import { useState } from 'react';
import { getSocket } from '@/lib/socket';
import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';

export default function TurnExplainInput() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const { currentTurn, turnOrder } = useGameStore();
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  const isMyTurn = turnOrder[currentTurn] === myPlayerId;
  const currentPlayer = room?.players.find((p) => p.id === turnOrder[currentTurn]);

  const handleExplain = () => {
    if (!text.trim() || !isMyTurn) return;
    setLoading(true);
    const socket = getSocket();
    socket.emit('turn_action', { explanation: text.trim() }, (res: { success: boolean; error?: string }) => {
      setLoading(false);
      if (res.success) {
        setText('');
      }
    });
  };

  return (
    <div className="p-3 border-t border-foreground/10 space-y-2">
      {/* 현재 턴 안내 */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-foreground/50">
          {currentPlayer
            ? isMyTurn
              ? '🎤 당신의 턴입니다! 주제에 대해 설명하세요.'
              : `⏳ ${currentPlayer.nickname}님의 턴입니다...`
            : '턴 진행 중...'}
        </span>
        <span className="text-xs text-foreground/40">
          턴 {currentTurn + 1}/{turnOrder.length}
        </span>
      </div>

      {/* 설명 입력 */}
      <div className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && isMyTurn && handleExplain()}
          placeholder={isMyTurn ? '주제에 대해 설명하세요...' : '당신의 턴이 아닙니다'}
          disabled={!isMyTurn || loading}
          className="flex-1 px-3 py-2 rounded-lg border border-foreground/20 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50 disabled:bg-foreground/5"
        />
        <button
          onClick={handleExplain}
          disabled={!isMyTurn || !text.trim() || loading}
          className="px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 transition disabled:opacity-50"
        >
          {loading ? '...' : '설명하기'}
        </button>
      </div>
    </div>
  );
}
