'use client';

import { useState } from 'react';

interface RoleRevealModalProps {
  topic: string;
  onClose: () => void;
}

export default function RoleRevealModal({ topic, onClose }: RoleRevealModalProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-sm mx-4 p-6 rounded-2xl bg-background space-y-4 text-center">
        <h2 className="text-xl font-bold">당신의 주제</h2>

        {!revealed ? (
          <>
            <p className="text-foreground/60 text-sm">터치하여 주제를 확인하세요</p>
            <button
              onClick={() => setRevealed(true)}
              className="w-full py-4 rounded-xl bg-foreground/10 hover:bg-foreground/20 transition text-lg font-semibold"
            >
              👀 주제 확인하기
            </button>
          </>
        ) : (
          <>
            <div className="p-4 rounded-xl bg-purple-500/10 border-2 border-purple-500">
              <p className="text-xs text-foreground/50 mb-1">당신의 주제</p>
              <p className="text-2xl font-bold text-purple-500">{topic}</p>
            </div>

            <p className="text-xs text-foreground/50">
              대화를 통해 누가 다른 주제를 받았는지 찾아내세요!
            </p>

            <button
              onClick={onClose}
              className="w-full py-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
            >
              확인
            </button>
          </>
        )}
      </div>
    </div>
  );
}
