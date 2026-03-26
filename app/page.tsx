'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSocket } from '@/lib/socket';
import { useRoomStore } from '@/store/useRoomStore';

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<'idle' | 'join'>('idle');
  const [roomCode, setRoomCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = () => {
    console.log('[DEBUG] handleCreate called, nickname:', JSON.stringify(nickname));
    if (!nickname.trim()) {
      setError('닉네임을 입력해주세요.');
      return;
    }
    setError('');
    setLoading(true);

    const socket = getSocket();
    console.log('[DEBUG] socket obtained, connecting...');

    socket.on('connect', () => {
      console.log('[DEBUG] socket connected, id:', socket.id);
    });
    socket.on('connect_error', (err) => {
      console.error('[DEBUG] socket connect_error:', err.message);
      setLoading(false);
      setError('서버 연결에 실패했습니다: ' + err.message);
    });

    socket.connect();
    console.log('[DEBUG] socket.connect() called, connected:', socket.connected);

    socket.emit('create_room', { nickname: nickname.trim() }, (res: { success: boolean; roomCode?: string; error?: string }) => {
      console.log('[DEBUG] create_room callback:', JSON.stringify(res));
      setLoading(false);
      if (res.success && res.roomCode) {
        useRoomStore.getState().setMyPlayerId(socket.id!);
        router.push(`/room/${res.roomCode}`);
      } else {
        setError(res.error || '방 생성에 실패했습니다.');
      }
    });
  };

  const handleJoin = () => {
    if (!nickname.trim()) {
      setError('닉네임을 입력해주세요.');
      return;
    }
    if (!roomCode.trim()) {
      setError('방 코드를 입력해주세요.');
      return;
    }
    setError('');
    setLoading(true);

    const socket = getSocket();
    socket.connect();

    socket.emit('join_room', { roomCode: roomCode.trim().toUpperCase(), nickname: nickname.trim() }, (res: { success: boolean; roomCode?: string; error?: string }) => {
      setLoading(false);
      if (res.success && res.roomCode) {
        useRoomStore.getState().setMyPlayerId(socket.id!);
        router.push(`/room/${res.roomCode}`);
      } else {
        setError(res.error || '방 참여에 실패했습니다.');
        socket.disconnect();
      }
    });
  };

  return (
    <main className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight">AI 라이어 게임</h1>
          <p className="mt-2 text-foreground/60">숨어있는 라이어를 찾아라!</p>
        </div>

        <div className="space-y-4">
          {/* 닉네임 입력 */}
          <div>
            <label className="block text-sm font-medium mb-1">닉네임</label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="닉네임을 입력하세요"
              maxLength={10}
              className="w-full px-4 py-3 rounded-lg border border-foreground/20 bg-background text-foreground placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm">{error}</p>
          )}

          {/* 방 만들기 */}
          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full py-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-50"
          >
            {loading ? '처리 중...' : '방 만들기'}
          </button>

          {/* 구분선 */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-foreground/20" />
            <span className="text-sm text-foreground/40">또는</span>
            <div className="flex-1 h-px bg-foreground/20" />
          </div>

          {/* 방 참여하기 */}
          {mode === 'idle' ? (
            <button
              onClick={() => setMode('join')}
              className="w-full py-3 rounded-lg border border-foreground/20 font-semibold hover:bg-foreground/5 transition"
            >
              방 참여하기
            </button>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="방 코드 입력 (예: A1B2C)"
                maxLength={5}
                className="w-full px-4 py-3 rounded-lg border border-foreground/20 bg-background text-foreground placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-green-500 text-center tracking-widest text-lg font-mono"
              />
              <button
                onClick={handleJoin}
                disabled={loading}
                className="w-full py-3 rounded-lg bg-green-600 text-white font-semibold hover:bg-green-700 transition disabled:opacity-50"
              >
                {loading ? '처리 중...' : '참여하기'}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
