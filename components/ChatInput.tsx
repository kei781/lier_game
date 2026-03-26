'use client';

import { useState } from 'react';
import { getSocket } from '@/lib/socket';

export default function ChatInput() {
  const [text, setText] = useState('');

  const handleSend = () => {
    if (!text.trim()) return;
    const socket = getSocket();
    socket.emit('chat_message', { content: text.trim() });
    setText('');
  };

  return (
    <div className="flex gap-2 p-3 border-t border-foreground/10">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
        placeholder="채팅을 입력하세요..."
        className="flex-1 px-3 py-2 rounded-lg border border-foreground/20 bg-background text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <button
        onClick={handleSend}
        disabled={!text.trim()}
        className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50"
      >
        전송
      </button>
    </div>
  );
}
