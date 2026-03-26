'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getSocket } from '@/lib/socket';
import { useRoomStore } from '@/store/useRoomStore';
import { useGameStore } from '@/store/useGameStore';
import TopicSelector from '@/components/TopicSelector';
import RoleRevealModal from '@/components/RoleRevealModal';
import GameHeader from '@/components/GameHeader';
import ChatArea from '@/components/ChatArea';
import ChatInput from '@/components/ChatInput';
import TurnExplainInput from '@/components/TurnExplainInput';
import ExplanationSidebar from '@/components/ExplanationSidebar';
import ExtendVoteUI from '@/components/ExtendVoteUI';
import SuspectVoteUI from '@/components/SuspectVoteUI';
import LiarGuessUI from '@/components/LiarGuessUI';
import ResultScreen from '@/components/ResultScreen';
import type { RoomStatePayload, GamePhase, Message, Explanation, VoteStatus, GameResult } from '@/types/game';

export default function RoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomCode = params.code as string;
  const {
    room, myPlayerId, gamePhase, myTopic, roleRevealed,
    setRoom, setGameState, setMyPlayerId, setGamePhase, setMyTopic, setRoleRevealed, reset,
  } = useRoomStore();
  const { addMessage, setTurnState, setExplanations, addExplanation, setVoteStatus, setVoteTimeLeft, setVoteResult, setGameResult, reset: resetGame } = useGameStore();
  const [copied, setCopied] = useState(false);

  const myPlayer = room?.players.find((p) => p.id === myPlayerId);
  const isHost = myPlayer?.isHost ?? false;

  useEffect(() => {
    const socket = getSocket();

    if (!socket.connected) {
      router.push('/');
      return;
    }

    if (socket.id && !myPlayerId) {
      setMyPlayerId(socket.id);
    }

    // 재연결 시 방 상태 재요청
    const handleReconnect = () => {
      socket.emit('get_room_state', { roomCode }, (res: { success: boolean; data?: RoomStatePayload }) => {
        if (res.success && res.data) {
          setRoom(res.data.room);
          setGameState(res.data.gameState);
        }
      });
    };
    socket.on('connect', handleReconnect);

    const handleRoomUpdate = (payload: RoomStatePayload) => {
      setRoom(payload.room);
      setGameState(payload.gameState);
    };

    const handleGamePhase = (payload: { phase: GamePhase; isLiar?: boolean }) => {
      setGamePhase(payload.phase, payload.isLiar ?? null);
    };

    const handleRoleAssigned = (payload: { topic: string }) => {
      setMyTopic(payload.topic);
    };

    const handleChatMessage = (msg: Message) => {
      addMessage(msg);
    };

    const handleTurnAction = (payload: { playerId: string; nickname: string; explanation: string; turnIndex: number; round: number }) => {
      addExplanation({
        playerId: payload.playerId,
        nickname: payload.nickname,
        content: payload.explanation,
        round: payload.round,
        turnIndex: payload.turnIndex,
      });
    };

    const handleGameStateUpdate = (payload: { currentTurn: number; round: number; turnOrder: string[]; explanations: Explanation[] }) => {
      setTurnState(payload.currentTurn, payload.round, payload.turnOrder);
      setExplanations(payload.explanations);
    };

    const handleVoteStatus = (payload: VoteStatus) => {
      setVoteStatus(payload);
      if (payload.timeLeft > 0) setVoteTimeLeft(payload.timeLeft);
    };

    const handleVoteTimer = (payload: { timeLeft: number }) => {
      setVoteTimeLeft(payload.timeLeft);
    };

    const handleVoteResult = (payload: Record<string, unknown>) => {
      setVoteResult(payload);
    };

    const handleGameResult = (payload: GameResult) => {
      setGameResult(payload);
    };

    socket.on('room_state_update', handleRoomUpdate);
    socket.on('game_phase', handleGamePhase);
    socket.on('role_assigned', handleRoleAssigned);
    socket.on('chat_message', handleChatMessage);
    socket.on('turn_action', handleTurnAction);
    socket.on('game_state_update', handleGameStateUpdate);
    socket.on('vote_status', handleVoteStatus);
    socket.on('vote_timer', handleVoteTimer);
    socket.on('vote_result', handleVoteResult);
    socket.on('game_result', handleGameResult);

    socket.emit('get_room_state', { roomCode }, (res: { success: boolean; data?: RoomStatePayload }) => {
      if (res.success && res.data) {
        setRoom(res.data.room);
        setGameState(res.data.gameState);
      }
    });

    return () => {
      socket.off('room_state_update', handleRoomUpdate);
      socket.off('game_phase', handleGamePhase);
      socket.off('role_assigned', handleRoleAssigned);
      socket.off('chat_message', handleChatMessage);
      socket.off('turn_action', handleTurnAction);
      socket.off('game_state_update', handleGameStateUpdate);
      socket.off('vote_status', handleVoteStatus);
      socket.off('vote_timer', handleVoteTimer);
      socket.off('vote_result', handleVoteResult);
      socket.off('game_result', handleGameResult);
      socket.off('connect', handleReconnect);
    };
  }, [router, roomCode, myPlayerId, setRoom, setGameState, setMyPlayerId, setGamePhase, setMyTopic, addMessage, setTurnState, setExplanations, addExplanation, setVoteStatus, setVoteTimeLeft, setVoteResult, setGameResult]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleLeave = () => {
    const socket = getSocket();
    socket.emit('leave_room');
    socket.disconnect();
    reset();
    resetGame();
    router.push('/');
  };

  const handleMaxPlayersChange = (value: number) => {
    const socket = getSocket();
    socket.emit('update_settings', { maxPlayers: value });
  };

  const handleStartGame = (category: string | null, customData?: string) => {
    const socket = getSocket();
    if (customData) {
      // AI 커스텀 주제
      const parsed = JSON.parse(customData);
      socket.emit('start_game_custom', { real: parsed.real, fake: parsed.fake }, (res: { success: boolean; error?: string }) => {
        if (!res.success) {
          alert(res.error || '게임 시작에 실패했습니다.');
        }
      });
    } else {
      // 프리셋 카테고리 (or 랜덤)
      socket.emit('start_game', { category }, (res: { success: boolean; error?: string }) => {
        if (!res.success) {
          alert(res.error || '게임 시작에 실패했습니다.');
        }
      });
    }
  };

  const handleRoleConfirmed = () => {
    setRoleRevealed(true);
    // 서버에 준비 완료 알림 → turn_explain으로 전환
    const socket = getSocket();
    socket.emit('ready_to_play');
  };

  if (!room) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <p className="text-foreground/60">방 정보를 불러오는 중...</p>
      </main>
    );
  }

  // === 주제 확인 모달 ===
  const showTopicModal = gamePhase === 'role_assign' && myTopic && !roleRevealed;

  // === 주제 배정 후 화면 ===
  if (gamePhase === 'role_assign') {
    return (
      <main className="flex-1 flex items-center justify-center p-4">
        {showTopicModal && (
          <RoleRevealModal
            topic={myTopic}
            onClose={handleRoleConfirmed}
          />
        )}
        <div className="w-full max-w-lg space-y-6 text-center">
          <h1 className="text-2xl font-bold">주제가 배정되었습니다!</h1>

          {roleRevealed && myTopic && (
            <div className="p-4 rounded-xl bg-purple-500/10 border-2 border-purple-500">
              <p className="text-xl font-bold text-purple-500">주제: {myTopic}</p>
            </div>
          )}

          <p className="text-foreground/50">곧 게임이 시작됩니다...</p>
        </div>
      </main>
    );
  }

  // === 게임 진행 화면 (turn_explain) ===
  if (gamePhase === 'turn_explain') {
    return (
      <main className="flex-1 flex flex-col h-screen">
        <GameHeader />
        <div className="flex-1 flex flex-col overflow-hidden">
          <ChatArea />
          <TurnExplainInput />
          <ChatInput />
        </div>
        <ExplanationSidebar />
      </main>
    );
  }

  // === 연장 투표 ===
  if (gamePhase === 'extend_vote') {
    return (
      <main className="flex-1 flex flex-col h-screen">
        <GameHeader />
        <ExtendVoteUI />
        <ExplanationSidebar />
      </main>
    );
  }

  // === 지목 투표 ===
  if (gamePhase === 'final_vote') {
    return (
      <main className="flex-1 flex flex-col h-screen">
        <GameHeader />
        <SuspectVoteUI />
        <ExplanationSidebar />
      </main>
    );
  }

  // === 라이어 정답 맞추기 ===
  if (gamePhase === 'liar_guess') {
    return (
      <main className="flex-1 flex flex-col h-screen">
        <LiarGuessUI />
      </main>
    );
  }

  // === 결과 화면 ===
  if (gamePhase === 'result') {
    return (
      <main className="flex-1 flex flex-col h-screen">
        <ResultScreen />
      </main>
    );
  }

  // === 대기실 (기본 화면) ===
  return (
    <main className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        {/* 헤더 */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">대기실</h1>
          <div className="flex items-center justify-center gap-2">
            <span className="text-lg font-mono tracking-widest bg-foreground/10 px-4 py-2 rounded-lg">
              {roomCode}
            </span>
            <button
              onClick={handleCopyCode}
              className="px-3 py-2 rounded-lg border border-foreground/20 text-sm hover:bg-foreground/5 transition"
            >
              {copied ? '복사됨!' : '복사'}
            </button>
          </div>
          <p className="text-sm text-foreground/50">
            {room.players.length} / {room.settings.maxPlayers}명
          </p>
        </div>

        {/* 방장 설정 */}
        {isHost && room.status === 'waiting' && (
          <div className="p-4 rounded-lg border border-foreground/10 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground/70">방 설정 (방장)</h2>
              <div className="flex items-center gap-2">
                <label className="text-xs text-foreground/50">최대 인원:</label>
                <select
                  value={room.settings.maxPlayers}
                  onChange={(e) => handleMaxPlayersChange(Number(e.target.value))}
                  className="px-2 py-1 rounded border border-foreground/20 bg-background text-foreground text-sm"
                >
                  {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>{n}명</option>
                  ))}
                </select>
              </div>
            </div>
            <TopicSelector
              onStart={handleStartGame}
              disabled={room.players.length < 3}
              playerCount={room.players.length}
            />
          </div>
        )}

        {/* 비방장 대기 메시지 */}
        {!isHost && room.status === 'waiting' && (
          <div className="p-4 rounded-lg border border-foreground/10 text-center">
            <p className="text-foreground/50 text-sm">방장이 게임을 시작하면 자동으로 진행됩니다.</p>
          </div>
        )}

        {/* 참가자 목록 */}
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-foreground/70">참가자</h2>
          <ul className="space-y-2">
            {room.players.map((player) => (
              <li
                key={player.id}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border ${
                  player.id === myPlayerId
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-foreground/10'
                }`}
              >
                <span className="font-medium">
                  {player.nickname}
                  {player.id === myPlayerId && (
                    <span className="ml-2 text-xs text-blue-500">(나)</span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  {player.score > 0 && (
                    <span className="text-xs font-bold text-foreground/50">{player.score}점</span>
                  )}
                  {player.isHost && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-600 font-medium">
                      방장
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* 나가기 버튼 */}
        <button
          onClick={handleLeave}
          className="w-full py-2 rounded-lg border border-red-500/30 text-red-500 text-sm hover:bg-red-500/10 transition"
        >
          방 나가기
        </button>
      </div>
    </main>
  );
}
