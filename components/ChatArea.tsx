'use client';

import { useEffect, useRef } from 'react';
import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';

export default function ChatArea() {
  const messages = useGameStore((s) => s.messages);
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2">
      {messages.length === 0 && (
        <p className="text-center text-foreground/30 text-sm py-8">
          채팅이 시작되면 여기에 표시됩니다
        </p>
      )}
      {messages.map((msg) => {
        if (msg.type === 'system') {
          // 시스템 메시지: 입장/퇴장/턴완료/투표 등
          const isJoinLeave = msg.content.includes('입장') || msg.content.includes('퇴장');
          const isImportant = msg.content.includes('종료') || msg.content.includes('시작') || msg.content.includes('지목');
          return (
            <div key={msg.id} className="text-center py-0.5">
              <span className={`text-xs px-3 py-1 rounded-full inline-block ${
                isImportant
                  ? 'bg-purple-500/10 text-purple-500 font-medium'
                  : isJoinLeave
                  ? 'bg-foreground/5 text-foreground/30'
                  : 'bg-foreground/5 text-foreground/40'
              }`}>
                {msg.content}
              </span>
            </div>
          );
        }
        const isMe = msg.playerId === myPlayerId;
        return (
          <div key={msg.id} className={`flex gap-2 ${isMe ? 'justify-end' : ''}`}>
            {!isMe && (
              <span className="font-semibold text-sm shrink-0 text-foreground/70">{msg.nickname}</span>
            )}
            <span className={`text-sm break-all px-2.5 py-1 rounded-lg max-w-[80%] ${
              isMe
                ? 'bg-blue-600 text-white rounded-br-sm'
                : 'bg-foreground/5 text-foreground/80 rounded-bl-sm'
            }`}>
              {msg.content}
            </span>
            {isMe && (
              <span className="font-semibold text-sm shrink-0 text-blue-500">{msg.nickname}</span>
            )}
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
