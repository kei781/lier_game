import { Server as SocketServer } from 'socket.io';
import type { Server as HttpServer } from 'http';
import type {
  Room,
  Player,
  GameState,
  GameResult,
  ScoreChange,
  VoteSummary,
  CreateRoomPayload,
  JoinRoomPayload,
  RoomStatePayload,
} from '../types/game';
import { filterBannedWord } from '../lib/wordFilter';
import { getRandomTopicPair, TOPIC_CATEGORIES } from '../lib/topics';

// In-memory room storage
const rooms = new Map<string, Room>();
const gameStates = new Map<string, GameState>();

// Vote tracking
const extendVotes = new Map<string, Map<string, 'extend' | 'end'>>(); // roomCode → (playerId → vote)
const suspectVotes = new Map<string, Map<string, string>>(); // roomCode → (playerId → targetId)
const voteTimers = new Map<string, NodeJS.Timeout>(); // roomCode → timer
const gameResults = new Map<string, GameResult>(); // roomCode → result

// Timer durations (ms)
const EXTEND_VOTE_TIME = 20_000;  // 20초
const FINAL_VOTE_TIME = 30_000;   // 30초
const LIAR_GUESS_TIME = 15_000;   // 15초

// Generate 5-character alphanumeric room code
function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 혼동 문자 제외 (0/O, 1/I)
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getRoomStatePayload(roomCode: string): RoomStatePayload | null {
  const room = rooms.get(roomCode);
  if (!room) return null;
  const gs = gameStates.get(roomCode);
  // realTopic/fakeTopic은 클라이언트에 보내지 않음
  const safeGameState = gs
    ? {
        currentTurn: gs.currentTurn,
        round: gs.round,
        realTopic: '',
        fakeTopic: '',
        phase: gs.phase,
        explanations: gs.explanations,
        turnOrder: gs.turnOrder,
      }
    : null;
  // player.role을 클라이언트에 보내지 않음 (게임 중 역할 비공개)
  const safeRoom = {
    ...room,
    players: room.players.map((p) => ({
      ...p,
      role: null as Player['role'],
    })),
  };
  return { room: safeRoom, gameState: safeGameState };
}

export function initSocket(httpServer: HttpServer) {
  const io = new SocketServer(httpServer, {
    cors: { origin: '*' },
  });

  io.on('connection', (socket) => {
    let currentRoom: string | null = null;
    let currentPlayerId: string = socket.id;

    // === create_room ===
    socket.on('create_room', (payload: CreateRoomPayload, callback) => {
      const roomCode = generateRoomCode();
      const player: Player = {
        id: socket.id,
        nickname: payload.nickname,
        role: null,
        isHost: true,
        score: 0,
      };

      const room: Room = {
        roomCode,
        players: [player],
        hostId: socket.id,
        status: 'waiting',
        settings: { maxPlayers: 6 },
      };

      rooms.set(roomCode, room);
      socket.join(roomCode);
      currentRoom = roomCode;
      currentPlayerId = socket.id;

      callback?.({ success: true, roomCode });
      io.to(roomCode).emit('room_state_update', getRoomStatePayload(roomCode));
    });

    // === join_room ===
    socket.on('join_room', (payload: JoinRoomPayload, callback) => {
      const { roomCode, nickname } = payload;
      const room = rooms.get(roomCode.toUpperCase());

      if (!room) {
        callback?.({ success: false, error: '존재하지 않는 방입니다.' });
        return;
      }

      if (room.status !== 'waiting') {
        callback?.({ success: false, error: '이미 게임이 진행 중입니다.' });
        return;
      }

      if (room.players.length >= room.settings.maxPlayers) {
        callback?.({ success: false, error: '방이 가득 찼습니다.' });
        return;
      }

      // FR1: 닉네임 중복 검사
      if (room.players.some((p) => p.nickname === nickname)) {
        callback?.({ success: false, error: '이미 사용 중인 닉네임입니다.' });
        return;
      }

      const player: Player = {
        id: socket.id,
        nickname,
        role: null,
        isHost: false,
        score: 0,
      };

      room.players.push(player);
      socket.join(room.roomCode);
      currentRoom = room.roomCode;
      currentPlayerId = socket.id;

      callback?.({ success: true, roomCode: room.roomCode });
      io.to(room.roomCode).emit('room_state_update', getRoomStatePayload(room.roomCode));
      io.to(room.roomCode).emit('chat_message', {
        id: `sys-join-${Date.now()}`,
        playerId: 'system',
        nickname: '시스템',
        content: `${nickname}님이 입장했습니다.`,
        type: 'system',
        timestamp: Date.now(),
      });
    });

    // === update_settings (방장 전용) ===
    socket.on('update_settings', (payload: { maxPlayers: number }) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      if (!room || room.hostId !== socket.id) return;

      room.settings.maxPlayers = Math.min(Math.max(payload.maxPlayers, 3), 10);
      io.to(currentRoom).emit('room_state_update', getRoomStatePayload(currentRoom));
    });

    // === start_game (방장: 카테고리/키워드로 바로 게임 시작) ===
    socket.on('start_game', (payload: { category?: string; keyword?: string } | null, callback) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      if (!room || room.hostId !== socket.id) return;
      if (room.players.length < 3) {
        callback?.({ success: false, error: '최소 3명이 필요합니다.' });
        return;
      }

      // 주제 결정 (카테고리 선택 or 랜덤)
      const category = payload?.category || null;
      const pair = getRandomTopicPair(category || undefined);
      const { real, fake } = pair;

      room.status = 'playing';

      // 랜덤으로 라이어 1명 선정
      const liarIndex = Math.floor(Math.random() * room.players.length);

      // 턴 순서 랜덤 셔플
      const turnOrder = room.players
        .map((p) => p.id)
        .sort(() => Math.random() - 0.5);

      // 역할 배정
      room.players.forEach((player, index) => {
        player.role = index === liarIndex ? 'liar' : 'citizen';
      });

      // GameState 생성
      const gameState: GameState = {
        currentTurn: 0,
        round: 1,
        realTopic: real,
        fakeTopic: fake,
        phase: 'role_assign',
        explanations: [],
        turnOrder,
      };
      gameStates.set(currentRoom, gameState);

      // 각 플레이어에게 개별적으로 주제만 전송 (역할은 알려주지 않음)
      room.players.forEach((player) => {
        const topic = player.role === 'liar' ? fake : real;
        io.to(player.id).emit('role_assigned', { topic });
      });

      io.to(currentRoom).emit('game_phase', { phase: 'role_assign' });
      io.to(currentRoom).emit('room_state_update', getRoomStatePayload(currentRoom));
      callback?.({ success: true });
    });

    // === start_game_custom (AI 커스텀 키워드로 게임 시작) ===
    socket.on('start_game_custom', async (payload: { real: string; fake: string }, callback) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      if (!room || room.hostId !== socket.id) return;
      if (room.players.length < 3) {
        callback?.({ success: false, error: '최소 3명이 필요합니다.' });
        return;
      }

      const { real, fake } = payload;
      room.status = 'playing';

      const liarIndex = Math.floor(Math.random() * room.players.length);
      const turnOrder = room.players
        .map((p) => p.id)
        .sort(() => Math.random() - 0.5);

      room.players.forEach((player, index) => {
        player.role = index === liarIndex ? 'liar' : 'citizen';
      });

      const gameState: GameState = {
        currentTurn: 0,
        round: 1,
        realTopic: real,
        fakeTopic: fake,
        phase: 'role_assign',
        explanations: [],
        turnOrder,
      };
      gameStates.set(currentRoom, gameState);

      room.players.forEach((player) => {
        const topic = player.role === 'liar' ? fake : real;
        io.to(player.id).emit('role_assigned', { topic });
      });

      io.to(currentRoom).emit('game_phase', { phase: 'role_assign' });
      io.to(currentRoom).emit('room_state_update', getRoomStatePayload(currentRoom));
      callback?.({ success: true });
    });

    // === start_turns (역할 확인 후 턴 진행 시작) ===
    socket.on('ready_to_play', () => {
      if (!currentRoom) return;
      const gameState = gameStates.get(currentRoom);
      if (!gameState || gameState.phase !== 'role_assign') return;

      // role_assign → turn_explain 전환
      gameState.phase = 'turn_explain';
      gameState.currentTurn = 0;
      io.to(currentRoom).emit('game_phase', { phase: 'turn_explain' });
      io.to(currentRoom).emit('game_state_update', {
        currentTurn: gameState.currentTurn,
        round: gameState.round,
        turnOrder: gameState.turnOrder,
        explanations: gameState.explanations,
      });
    });

    // === chat_message (자유 채팅 — 항상 가능) ===
    socket.on('chat_message', (payload: { content: string }) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      const gameState = gameStates.get(currentRoom);
      if (!room) return;

      const player = room.players.find((p) => p.id === socket.id);
      if (!player) return;

      // FR4: 금칙어 필터링
      const filteredContent = gameState
        ? filterBannedWord(payload.content, gameState.realTopic)
        : payload.content;

      io.to(currentRoom).emit('chat_message', {
        id: `${Date.now()}-${socket.id}`,
        playerId: socket.id,
        nickname: player.nickname,
        content: filteredContent,
        type: 'chat',
        timestamp: Date.now(),
      });
    });

    // === turn_action (턴 설명 — 자기 턴일 때만) ===
    socket.on('turn_action', (payload: { explanation: string }, callback) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      const gameState = gameStates.get(currentRoom);
      if (!room || !gameState) return;
      if (gameState.phase !== 'turn_explain') return;

      const player = room.players.find((p) => p.id === socket.id);
      if (!player) return;

      // 현재 턴인 플레이어만 설명 가능
      const currentPlayerId = gameState.turnOrder[gameState.currentTurn];
      if (socket.id !== currentPlayerId) {
        callback?.({ success: false, error: '지금은 당신의 턴이 아닙니다.' });
        return;
      }

      // FR4: 금칙어 필터링
      const filteredExplanation = filterBannedWord(payload.explanation, gameState.realTopic);

      // 설명 기록 추가
      gameState.explanations.push({
        playerId: socket.id,
        nickname: player.nickname,
        content: filteredExplanation,
        round: gameState.round,
        turnIndex: gameState.currentTurn,
      });

      // 설명을 전체에게 브로드캐스트
      io.to(currentRoom).emit('turn_action', {
        playerId: socket.id,
        nickname: player.nickname,
        explanation: filteredExplanation,
        turnIndex: gameState.currentTurn,
        round: gameState.round,
      });

      // 시스템 메시지
      io.to(currentRoom).emit('chat_message', {
        id: `sys-${Date.now()}`,
        playerId: 'system',
        nickname: '시스템',
        content: `${player.nickname}님이 설명을 완료했습니다.`,
        type: 'system',
        timestamp: Date.now(),
      });

      // 다음 턴으로 이동
      gameState.currentTurn++;

      if (gameState.currentTurn >= gameState.turnOrder.length) {
        // 모든 플레이어 턴 완료 → 연장 투표(Step 4)로 전환
        gameState.phase = 'extend_vote';
        extendVotes.set(currentRoom, new Map());
        io.to(currentRoom).emit('game_phase', { phase: 'extend_vote' });
        io.to(currentRoom).emit('vote_status', {
          phase: 'extend_vote',
          votes: {},
          totalPlayers: room.players.length,
          votedCount: 0,
          timeLeft: EXTEND_VOTE_TIME / 1000,
        });
        // 타이머 시작
        startVoteTimer(currentRoom, 'extend_vote', EXTEND_VOTE_TIME, io);
      }

      // 게임 상태 업데이트
      io.to(currentRoom).emit('game_state_update', {
        currentTurn: gameState.currentTurn,
        round: gameState.round,
        turnOrder: gameState.turnOrder,
        explanations: gameState.explanations,
      });

      callback?.({ success: true });
    });

    // === vote_extend (연장 투표) ===
    socket.on('vote_extend', (payload: { vote: 'extend' | 'end' }, callback) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      const gameState = gameStates.get(currentRoom);
      if (!room || !gameState || gameState.phase !== 'extend_vote') return;

      const votes = extendVotes.get(currentRoom);
      if (!votes) return;
      if (votes.has(socket.id)) {
        callback?.({ success: false, error: '이미 투표했습니다.' });
        return;
      }

      votes.set(socket.id, payload.vote);

      // 투표 현황 브로드캐스트 (누가 투표했는지만, 내용은 비공개)
      const votesObj: Record<string, string> = {};
      votes.forEach((v, k) => { votesObj[k] = v; });
      io.to(currentRoom).emit('vote_status', {
        phase: 'extend_vote',
        votes: votesObj,
        totalPlayers: room.players.length,
        votedCount: votes.size,
        timeLeft: 0,
      });

      callback?.({ success: true });

      // 모든 플레이어가 투표 완료
      if (votes.size >= room.players.length) {
        resolveExtendVote(currentRoom, io);
      }
    });

    // === vote_suspect (지목 투표) ===
    socket.on('vote_suspect', (payload: { targetId: string }, callback) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      const gameState = gameStates.get(currentRoom);
      if (!room || !gameState || gameState.phase !== 'final_vote') return;

      const votes = suspectVotes.get(currentRoom);
      if (!votes) return;
      if (votes.has(socket.id)) {
        callback?.({ success: false, error: '이미 투표했습니다.' });
        return;
      }

      // 자기 자신에게도 투표 가능 (전략적)
      if (!room.players.some(p => p.id === payload.targetId)) {
        callback?.({ success: false, error: '유효하지 않은 대상입니다.' });
        return;
      }

      votes.set(socket.id, payload.targetId);

      const votesObj: Record<string, string> = {};
      votes.forEach((v, k) => { votesObj[k] = v; });
      io.to(currentRoom).emit('vote_status', {
        phase: 'final_vote',
        votes: votesObj,
        totalPlayers: room.players.length,
        votedCount: votes.size,
        timeLeft: 0,
      });

      callback?.({ success: true });

      if (votes.size >= room.players.length) {
        resolveSuspectVote(currentRoom, io);
      }
    });

    // === liar_guess (라이어 정답 맞추기) ===
    socket.on('liar_guess', (payload: { guess: string }, callback) => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      const gameState = gameStates.get(currentRoom);
      if (!room || !gameState || gameState.phase !== 'liar_guess') return;

      // 라이어만 가능
      const player = room.players.find(p => p.id === socket.id);
      if (!player || player.role !== 'liar') {
        callback?.({ success: false, error: '라이어만 정답을 맞출 수 있습니다.' });
        return;
      }

      clearVoteTimer(currentRoom);

      const guess = payload.guess.trim();
      const isCorrect = guess.toLowerCase() === gameState.realTopic.toLowerCase();

      const suspectId = gameResults.get(currentRoom)?.suspectId || null;
      const suspectPlayer = suspectId ? room.players.find(p => p.id === suspectId) : null;
      const reason = isCorrect ? 'liar_guessed_correct' : 'citizen_caught_liar';
      const voteSummary = gameResults.get(currentRoom)?.voteSummary || [];
      const scores = calculateScores(room, reason);

      const result: GameResult = {
        winner: isCorrect ? 'liar' : 'citizen',
        liarId: player.id,
        liarNickname: player.nickname,
        realTopic: gameState.realTopic,
        fakeTopic: gameState.fakeTopic,
        suspectId,
        suspectNickname: suspectPlayer?.nickname || null,
        liarGuess: guess,
        liarGuessCorrect: isCorrect,
        reason,
        scores,
        voteSummary,
      };

      gameResults.set(currentRoom, result);
      gameState.phase = 'result';

      io.to(currentRoom).emit('game_phase', { phase: 'result' });
      io.to(currentRoom).emit('game_result', result);
      io.to(currentRoom).emit('room_state_update', getRoomStatePayload(currentRoom));
      callback?.({ success: true });
    });

    // === play_again (다시 하기 → 로비로 돌아가서 다시 시작) ===
    socket.on('play_again', () => {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      if (!room || room.hostId !== socket.id) return;

      // 게임 상태 초기화 (점수는 유지)
      gameStates.delete(currentRoom);
      gameResults.delete(currentRoom);
      extendVotes.delete(currentRoom);
      suspectVotes.delete(currentRoom);
      clearVoteTimer(currentRoom);

      room.status = 'waiting';
      room.players.forEach(p => { p.role = null; });

      io.to(currentRoom).emit('game_phase', { phase: null as unknown as string });
      io.to(currentRoom).emit('room_state_update', getRoomStatePayload(currentRoom));
    });

    // === get_room_state (로비 진입 시 현재 상태 요청) ===
    socket.on('get_room_state', (payload: { roomCode: string }, callback) => {
      const room = rooms.get(payload.roomCode);
      if (!room) {
        callback?.({ success: false, error: '존재하지 않는 방입니다.' });
        return;
      }
      callback?.({ success: true, data: getRoomStatePayload(payload.roomCode) });
    });

    // === leave_room ===
    socket.on('leave_room', () => {
      handleLeave();
    });

    // === disconnect ===
    socket.on('disconnect', () => {
      handleLeave();
    });

    function handleLeave() {
      if (!currentRoom) return;
      const room = rooms.get(currentRoom);
      if (!room) return;

      const leavingPlayer = room.players.find(p => p.id === currentPlayerId);
      const wasLiar = leavingPlayer?.role === 'liar';
      const roomCode = currentRoom;

      room.players = room.players.filter((p) => p.id !== currentPlayerId);
      socket.leave(currentRoom);

      if (room.players.length === 0) {
        // 방 삭제
        rooms.delete(roomCode);
        gameStates.delete(roomCode);
        extendVotes.delete(roomCode);
        suspectVotes.delete(roomCode);
        gameResults.delete(roomCode);
        clearVoteTimer(roomCode);
      } else {
        // 방장 위임
        if (room.hostId === currentPlayerId) {
          room.hostId = room.players[0].id;
          room.players[0].isHost = true;
        }

        // 시스템 메시지
        if (leavingPlayer) {
          io.to(roomCode).emit('chat_message', {
            id: `sys-${Date.now()}`,
            playerId: 'system',
            nickname: '시스템',
            content: `${leavingPlayer.nickname}님이 퇴장했습니다.`,
            type: 'system',
            timestamp: Date.now(),
          });
        }

        const gameState = gameStates.get(roomCode);
        if (gameState && room.status === 'playing') {
          // 라이어가 나가면 게임 강제 종료
          if (wasLiar) {
            clearVoteTimer(roomCode);
            gameState.phase = 'result';
            const result: GameResult = {
              winner: 'citizen',
              liarId: leavingPlayer!.id,
              liarNickname: leavingPlayer!.nickname,
              realTopic: gameState.realTopic,
              fakeTopic: gameState.fakeTopic,
              suspectId: null,
              suspectNickname: null,
              liarGuess: null,
              liarGuessCorrect: null,
              reason: 'citizen_caught_liar',
              scores: room.players.map(p => {
                const delta = p.role === 'citizen' ? 2 : 0;
                p.score += delta;
                return { playerId: p.id, nickname: p.nickname, role: (p.role || 'citizen') as 'citizen' | 'liar', scoreDelta: delta, totalScore: p.score };
              }),
              voteSummary: [],
            };
            gameResults.set(roomCode, result);
            io.to(roomCode).emit('chat_message', {
              id: `sys-${Date.now()}-end`,
              playerId: 'system',
              nickname: '시스템',
              content: `라이어 ${leavingPlayer!.nickname}님이 퇴장하여 게임이 종료됩니다. 시민 승리!`,
              type: 'system',
              timestamp: Date.now(),
            });
            io.to(roomCode).emit('game_phase', { phase: 'result' });
            io.to(roomCode).emit('game_result', result);
          } else if (gameState.phase === 'turn_explain') {
            // 턴 중 이탈: turnOrder에서 제거 + 현재 턴 스킵
            const idx = gameState.turnOrder.indexOf(currentPlayerId);
            if (idx !== -1) {
              gameState.turnOrder.splice(idx, 1);
              // 현재 턴이 이탈자 이후면 조정
              if (gameState.currentTurn > idx) {
                gameState.currentTurn--;
              } else if (gameState.currentTurn === idx && gameState.currentTurn >= gameState.turnOrder.length) {
                // 마지막 턴이 빠졌으면 → 투표로
                gameState.phase = 'extend_vote';
                extendVotes.set(roomCode, new Map());
                io.to(roomCode).emit('game_phase', { phase: 'extend_vote' });
                io.to(roomCode).emit('vote_status', {
                  phase: 'extend_vote',
                  votes: {},
                  totalPlayers: room.players.length,
                  votedCount: 0,
                  timeLeft: 20,
                });
                startVoteTimer(roomCode, 'extend_vote', 20_000, io);
              }
            }
            io.to(roomCode).emit('game_state_update', {
              currentTurn: gameState.currentTurn,
              round: gameState.round,
              turnOrder: gameState.turnOrder,
              explanations: gameState.explanations,
            });
          }
          // 투표 중 이탈: 투표 인원 재계산
          else if (gameState.phase === 'extend_vote') {
            const votes = extendVotes.get(roomCode);
            if (votes) {
              votes.delete(currentPlayerId);
              if (votes.size >= room.players.length) {
                resolveExtendVote(roomCode, io);
              }
            }
          } else if (gameState.phase === 'final_vote') {
            const votes = suspectVotes.get(roomCode);
            if (votes) {
              votes.delete(currentPlayerId);
              if (votes.size >= room.players.length) {
                resolveSuspectVote(roomCode, io);
              }
            }
          }
        }

        io.to(roomCode).emit('room_state_update', getRoomStatePayload(roomCode));
      }

      currentRoom = null;
    }
  });

  // === Helper: calculate scores & build vote summary ===

  function calculateScores(room: Room, reason: string): ScoreChange[] {
    // 시민 승리 (라이어 맞추고 + 라이어 정답 실패): 시민 전원 +2, 라이어 +0
    // 라이어 승리 (지목 실패): 라이어 +3, 시민 전원 +0
    // 라이어 승리 (지목 당했지만 정답 맞춤): 라이어 +2, 시민 전원 +1
    return room.players.map(p => {
      let delta = 0;
      if (reason === 'citizen_caught_liar') {
        delta = p.role === 'citizen' ? 2 : 0;
      } else if (reason === 'liar_not_caught') {
        delta = p.role === 'liar' ? 3 : 0;
      } else if (reason === 'liar_guessed_correct') {
        delta = p.role === 'liar' ? 2 : 1;
      }
      p.score += delta;
      return {
        playerId: p.id,
        nickname: p.nickname,
        role: p.role as 'citizen' | 'liar',
        scoreDelta: delta,
        totalScore: p.score,
      };
    });
  }

  function buildVoteSummary(roomCode: string, room: Room): VoteSummary[] {
    const votes = suspectVotes.get(roomCode);
    if (!votes) return [];
    const summary: VoteSummary[] = [];
    votes.forEach((targetId, voterId) => {
      const voter = room.players.find(p => p.id === voterId);
      const target = room.players.find(p => p.id === targetId);
      if (voter && target) {
        summary.push({
          voterId,
          voterNickname: voter.nickname,
          targetId,
          targetNickname: target.nickname,
        });
      }
    });
    return summary;
  }

  // === Helper functions for voting ===

  function clearVoteTimer(roomCode: string) {
    const timer = voteTimers.get(roomCode);
    if (timer) {
      clearTimeout(timer);
      voteTimers.delete(roomCode);
    }
  }

  function startVoteTimer(roomCode: string, phase: string, duration: number, io: SocketServer) {
    clearVoteTimer(roomCode);

    // 카운트다운 브로드캐스트 (매초)
    let timeLeft = Math.floor(duration / 1000);
    const interval = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(interval);
        return;
      }
      io.to(roomCode).emit('vote_timer', { timeLeft });
    }, 1000);

    const timer = setTimeout(() => {
      clearInterval(interval);
      if (phase === 'extend_vote') {
        resolveExtendVote(roomCode, io);
      } else if (phase === 'final_vote') {
        resolveSuspectVote(roomCode, io);
      } else if (phase === 'liar_guess') {
        resolveLiarGuessTimeout(roomCode, io);
      }
    }, duration);

    voteTimers.set(roomCode, timer);
  }

  function resolveExtendVote(roomCode: string, io: SocketServer) {
    clearVoteTimer(roomCode);
    const room = rooms.get(roomCode);
    const gameState = gameStates.get(roomCode);
    const votes = extendVotes.get(roomCode);
    if (!room || !gameState || !votes) return;

    // 미투표자는 '종료'로 처리
    let extendCount = 0;
    let endCount = 0;
    votes.forEach(v => { if (v === 'extend') extendCount++; else endCount++; });
    // 미투표자 = 종료
    endCount += room.players.length - votes.size;

    const votesObj: Record<string, string> = {};
    votes.forEach((v, k) => { votesObj[k] = v; });

    if (extendCount > endCount) {
      // 연장: 다음 라운드 시작
      gameState.round++;
      gameState.currentTurn = 0;
      gameState.phase = 'turn_explain';
      extendVotes.delete(roomCode);

      io.to(roomCode).emit('vote_result', { phase: 'extend_vote', result: 'extend', votes: votesObj, extendCount, endCount });
      io.to(roomCode).emit('game_phase', { phase: 'turn_explain' });
      io.to(roomCode).emit('game_state_update', {
        currentTurn: gameState.currentTurn,
        round: gameState.round,
        turnOrder: gameState.turnOrder,
        explanations: gameState.explanations,
      });
      io.to(roomCode).emit('chat_message', {
        id: `sys-${Date.now()}`,
        playerId: 'system',
        nickname: '시스템',
        content: `연장 투표 가결! 라운드 ${gameState.round} 시작합니다.`,
        type: 'system',
        timestamp: Date.now(),
      });
    } else {
      // 종료: 지목 투표로 전환
      gameState.phase = 'final_vote';
      extendVotes.delete(roomCode);
      suspectVotes.set(roomCode, new Map());

      io.to(roomCode).emit('vote_result', { phase: 'extend_vote', result: 'end', votes: votesObj, extendCount, endCount });
      io.to(roomCode).emit('game_phase', { phase: 'final_vote' });
      io.to(roomCode).emit('vote_status', {
        phase: 'final_vote',
        votes: {},
        totalPlayers: room.players.length,
        votedCount: 0,
        timeLeft: FINAL_VOTE_TIME / 1000,
      });
      io.to(roomCode).emit('chat_message', {
        id: `sys-${Date.now()}`,
        playerId: 'system',
        nickname: '시스템',
        content: '투표 종료! 라이어를 지목하세요.',
        type: 'system',
        timestamp: Date.now(),
      });
      startVoteTimer(roomCode, 'final_vote', FINAL_VOTE_TIME, io);
    }
  }

  function resolveSuspectVote(roomCode: string, io: SocketServer) {
    clearVoteTimer(roomCode);
    const room = rooms.get(roomCode);
    const gameState = gameStates.get(roomCode);
    const votes = suspectVotes.get(roomCode);
    if (!room || !gameState || !votes) return;

    // 득표수 집계
    const tally = new Map<string, number>();
    votes.forEach(targetId => {
      tally.set(targetId, (tally.get(targetId) || 0) + 1);
    });

    // 최다 득표자 (동률 → 랜덤)
    let maxVotes = 0;
    tally.forEach(count => { if (count > maxVotes) maxVotes = count; });
    const topCandidates = Array.from(tally.entries()).filter(([, c]) => c === maxVotes).map(([id]) => id);
    const suspectId = topCandidates[Math.floor(Math.random() * topCandidates.length)];

    const votesObj: Record<string, string> = {};
    votes.forEach((v, k) => { votesObj[k] = v; });

    const suspect = room.players.find(p => p.id === suspectId);
    const liar = room.players.find(p => p.role === 'liar');

    if (!suspect || !liar) return;

    const voteSummary = buildVoteSummary(roomCode, room);

    if (suspect.role === 'liar') {
      // 라이어가 지목됨 → 라이어에게 정답 맞출 기회
      gameState.phase = 'liar_guess';
      // 중간 결과 저장 (scores는 liar_guess 결과에서 계산)
      gameResults.set(roomCode, {
        winner: 'citizen',
        liarId: liar.id,
        liarNickname: liar.nickname,
        realTopic: gameState.realTopic,
        fakeTopic: gameState.fakeTopic,
        suspectId,
        suspectNickname: suspect.nickname,
        liarGuess: null,
        liarGuessCorrect: null,
        reason: 'citizen_caught_liar',
        scores: [],
        voteSummary,
      });

      io.to(roomCode).emit('vote_result', {
        phase: 'final_vote',
        result: 'liar_caught',
        suspectId,
        suspectNickname: suspect.nickname,
        votes: votesObj,
      });
      // 각 플레이어에게 개별적으로 isLiar 전달
      room.players.forEach((p) => {
        io.to(p.id).emit('game_phase', { phase: 'liar_guess', isLiar: p.role === 'liar' });
      });
      io.to(roomCode).emit('chat_message', {
        id: `sys-${Date.now()}`,
        playerId: 'system',
        nickname: '시스템',
        content: `${suspect.nickname}님이 지목되었습니다! 라이어에게 마지막 기회가 주어집니다.`,
        type: 'system',
        timestamp: Date.now(),
      });
      startVoteTimer(roomCode, 'liar_guess', LIAR_GUESS_TIME, io);
    } else {
      // 라이어가 아닌 사람 지목 → 라이어 승리
      gameState.phase = 'result';
      const scores = calculateScores(room, 'liar_not_caught');
      const result: GameResult = {
        winner: 'liar',
        liarId: liar.id,
        liarNickname: liar.nickname,
        realTopic: gameState.realTopic,
        fakeTopic: gameState.fakeTopic,
        suspectId,
        suspectNickname: suspect.nickname,
        liarGuess: null,
        liarGuessCorrect: null,
        reason: 'liar_not_caught',
        scores,
        voteSummary,
      };
      gameResults.set(roomCode, result);

      io.to(roomCode).emit('vote_result', {
        phase: 'final_vote',
        result: 'liar_safe',
        suspectId,
        suspectNickname: suspect.nickname,
        votes: votesObj,
      });
      io.to(roomCode).emit('game_phase', { phase: 'result' });
      io.to(roomCode).emit('game_result', result);
      io.to(roomCode).emit('room_state_update', getRoomStatePayload(roomCode));
    }

    suspectVotes.delete(roomCode);
  }

  function resolveLiarGuessTimeout(roomCode: string, io: SocketServer) {
    clearVoteTimer(roomCode);
    const room = rooms.get(roomCode);
    const gameState = gameStates.get(roomCode);
    if (!room || !gameState) return;

    const liar = room.players.find(p => p.role === 'liar');
    if (!liar) return;

    const existing = gameResults.get(roomCode);
    const scores = calculateScores(room, 'citizen_caught_liar');
    const result: GameResult = {
      winner: 'citizen',
      liarId: liar.id,
      liarNickname: liar.nickname,
      realTopic: gameState.realTopic,
      fakeTopic: gameState.fakeTopic,
      suspectId: existing?.suspectId || null,
      suspectNickname: existing?.suspectNickname || null,
      liarGuess: null,
      liarGuessCorrect: false,
      reason: 'citizen_caught_liar',
      scores,
      voteSummary: existing?.voteSummary || [],
    };

    gameResults.set(roomCode, result);
    gameState.phase = 'result';

    io.to(roomCode).emit('game_phase', { phase: 'result' });
    io.to(roomCode).emit('game_result', result);
    io.to(roomCode).emit('room_state_update', getRoomStatePayload(roomCode));
  }

  return io;
}
