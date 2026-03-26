// Room status
export type RoomStatus = 'waiting' | 'playing' | 'voting' | 'result';

// Player role
export type PlayerRole = 'citizen' | 'liar' | null;

// Game phase
export type GamePhase =
  | 'role_assign'     // Step 2: 역할 배정
  | 'turn_explain'    // Step 3: 턴 진행 & 자유 채팅
  | 'extend_vote'     // Step 4: 연장 투표
  | 'final_vote'      // Step 5→6: 최종 지목 투표
  | 'liar_guess'      // Step 6: 라이어 정답 기회
  | 'result';         // Step 7: 결과 공개

// Message type
export type MessageType = 'chat' | 'explanation' | 'system';

export interface Player {
  id: string;
  nickname: string;
  role: PlayerRole;
  isHost: boolean;
  score: number;
}

export interface RoomSettings {
  maxPlayers: number;
}

export interface Room {
  roomCode: string;
  players: Player[];
  hostId: string;
  status: RoomStatus;
  settings: RoomSettings;
}

export interface GameState {
  currentTurn: number;
  round: number;
  realTopic: string;
  fakeTopic: string;
  phase: GamePhase;
  explanations: Explanation[];
  turnOrder: string[]; // player ids
}

// Voting
export interface VoteStatus {
  phase: 'extend_vote' | 'final_vote' | 'liar_guess';
  votes: Record<string, string>; // voterId → choice ('extend'|'end') or targetPlayerId
  totalPlayers: number;
  votedCount: number;
  timeLeft: number;
}

export interface ScoreChange {
  playerId: string;
  nickname: string;
  role: 'citizen' | 'liar';
  scoreDelta: number;
  totalScore: number;
}

export interface VoteSummary {
  voterId: string;
  voterNickname: string;
  targetId: string;
  targetNickname: string;
}

export interface GameResult {
  winner: 'citizen' | 'liar';
  liarId: string;
  liarNickname: string;
  realTopic: string;
  fakeTopic: string;
  suspectId: string | null;
  suspectNickname: string | null;
  liarGuess: string | null;
  liarGuessCorrect: boolean | null;
  reason: string; // 'liar_not_caught' | 'liar_guessed_correct' | 'citizen_caught_liar'
  scores: ScoreChange[];
  voteSummary: VoteSummary[];
}

export interface Explanation {
  playerId: string;
  nickname: string;
  content: string;
  round: number;
  turnIndex: number;
}

export interface Message {
  id: string;
  playerId: string;
  nickname: string;
  content: string;
  type: MessageType;
  timestamp: number;
}

// Socket event payloads
export interface CreateRoomPayload {
  nickname: string;
}

export interface JoinRoomPayload {
  roomCode: string;
  nickname: string;
}

export interface RoomStatePayload {
  room: Room;
  gameState: GameState | null;
}
