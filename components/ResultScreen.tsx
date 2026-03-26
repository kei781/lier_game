'use client';

import { useEffect, useState } from 'react';
import { useGameStore } from '@/store/useGameStore';
import { useRoomStore } from '@/store/useRoomStore';
import { getSocket } from '@/lib/socket';

export default function ResultScreen() {
  const { gameResult } = useGameStore();
  const { myPlayerId, room } = useRoomStore();
  const isHost = room?.hostId === myPlayerId;
  const [showContent, setShowContent] = useState(false);

  // 애니메이션: 마운트 후 딜레이
  useEffect(() => {
    const t = setTimeout(() => setShowContent(true), 300);
    return () => clearTimeout(t);
  }, []);

  if (!gameResult) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-foreground/50">결과를 불러오는 중...</p>
      </div>
    );
  }

  const iAmLiar = gameResult.liarId === myPlayerId;
  const iWon = (iAmLiar && gameResult.winner === 'liar') || (!iAmLiar && gameResult.winner === 'citizen');

  const handlePlayAgain = () => {
    const socket = getSocket();
    socket.emit('play_again');
  };

  const reasonText = () => {
    switch (gameResult.reason) {
      case 'liar_not_caught':
        return `${gameResult.suspectNickname}님이 지목되었지만, 라이어가 아니었습니다!`;
      case 'liar_guessed_correct':
        return `라이어 ${gameResult.liarNickname}님이 진짜 주제를 맞혔습니다!`;
      case 'citizen_caught_liar':
        return `시민들이 라이어 ${gameResult.liarNickname}님을 찾아냈습니다!`;
      default:
        return '';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className={`w-full max-w-md mx-auto space-y-5 transition-all duration-700 ${showContent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>

        {/* 승패 배너 */}
        <div className={`p-6 rounded-2xl text-center animate-[pulse_2s_ease-in-out_1] ${
          iWon ? 'bg-green-500/10 border-2 border-green-500' : 'bg-red-500/10 border-2 border-red-500'
        }`}>
          <p className={`text-4xl font-black ${iWon ? 'text-green-500' : 'text-red-500'}`}>
            {iWon ? '🎉 승리!' : '😢 패배...'}
          </p>
          <p className="text-lg font-bold mt-2">
            {gameResult.winner === 'liar' ? '🤥 라이어 승리' : '👤 시민 승리'}
          </p>
        </div>

        {/* 결과 설명 */}
        <p className="text-foreground/70 font-medium text-center">{reasonText()}</p>

        {/* 라이어 정체 공개 */}
        <div className="p-4 rounded-xl bg-foreground/5 border border-foreground/10 text-center">
          <p className="text-xs text-foreground/40 mb-1">라이어의 정체</p>
          <p className="text-xl font-black text-red-500">🤥 {gameResult.liarNickname}</p>
        </div>

        {/* 진짜/가짜 주제 */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 text-center">
            <p className="text-xs text-foreground/40 mb-1">진짜 주제</p>
            <p className="text-lg font-bold text-blue-500">{gameResult.realTopic}</p>
          </div>
          <div className="p-4 rounded-xl bg-orange-500/5 border border-orange-500/20 text-center">
            <p className="text-xs text-foreground/40 mb-1">가짜 주제</p>
            <p className="text-lg font-bold text-orange-500">{gameResult.fakeTopic}</p>
          </div>
        </div>

        {/* 라이어 정답 시도 */}
        {gameResult.liarGuess !== null && (
          <div className={`p-4 rounded-xl text-center ${
            gameResult.liarGuessCorrect
              ? 'bg-green-500/5 border border-green-500/20'
              : 'bg-red-500/5 border border-red-500/20'
          }`}>
            <p className="text-xs text-foreground/40 mb-1">라이어의 정답 시도</p>
            <p className={`text-lg font-bold ${gameResult.liarGuessCorrect ? 'text-green-500' : 'text-red-500'}`}>
              &quot;{gameResult.liarGuess}&quot; {gameResult.liarGuessCorrect ? '✅ 정답!' : '❌ 오답!'}
            </p>
          </div>
        )}

        {/* 투표 결과 요약 */}
        {gameResult.voteSummary.length > 0 && (
          <div className="p-4 rounded-xl bg-foreground/5 border border-foreground/10 space-y-2">
            <p className="text-xs font-bold text-foreground/50 mb-2">🗳️ 투표 결과</p>
            {gameResult.voteSummary.map((v, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-foreground/70">{v.voterNickname}</span>
                <span className="text-foreground/30">→</span>
                <span className={`font-medium ${
                  v.targetId === gameResult.liarId ? 'text-red-500' : 'text-foreground/70'
                }`}>
                  {v.targetNickname}
                  {v.targetId === gameResult.liarId && ' 🎯'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 승점 변동 */}
        {gameResult.scores.length > 0 && (
          <div className="p-4 rounded-xl bg-foreground/5 border border-foreground/10 space-y-2">
            <p className="text-xs font-bold text-foreground/50 mb-2">📊 점수</p>
            {gameResult.scores
              .sort((a, b) => b.totalScore - a.totalScore)
              .map((s) => (
              <div key={s.playerId} className={`flex items-center justify-between text-sm px-2 py-1.5 rounded-lg ${
                s.playerId === myPlayerId ? 'bg-blue-500/10' : ''
              }`}>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-1.5 py-0.5 rounded ${
                    s.role === 'liar' ? 'bg-red-500/20 text-red-500' : 'bg-blue-500/20 text-blue-500'
                  }`}>
                    {s.role === 'liar' ? '라이어' : '시민'}
                  </span>
                  <span className="font-medium">{s.nickname}</span>
                  {s.playerId === myPlayerId && (
                    <span className="text-xs text-blue-500">(나)</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {s.scoreDelta > 0 && (
                    <span className="text-green-500 font-bold text-xs animate-bounce">+{s.scoreDelta}</span>
                  )}
                  <span className="font-bold tabular-nums">{s.totalScore}점</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 버튼 (방장만) */}
        {isHost ? (
          <div className="pt-2">
            <button
              onClick={handlePlayAgain}
              className="w-full py-4 rounded-xl bg-blue-600 text-white font-bold text-lg hover:bg-blue-700 transition"
            >
              🔄 로비로 돌아가기
            </button>
          </div>
        ) : (
          <p className="text-sm text-foreground/40 text-center pt-2">방장이 다음 게임을 시작할 수 있습니다.</p>
        )}
      </div>
    </div>
  );
}
