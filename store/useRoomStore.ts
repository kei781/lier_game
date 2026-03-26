import { create } from 'zustand';
import type { Room, GameState, GamePhase, Player } from '@/types/game';

interface RoomStore {
  room: Room | null;
  gameState: GameState | null;
  myPlayerId: string | null;
  gamePhase: GamePhase | null;
  myTopic: string | null;
  roleRevealed: boolean;
  isLiar: boolean | null; // liar_guess phase에서만 서버가 알려줌
  setRoom: (room: Room | null) => void;
  setGameState: (gameState: GameState | null) => void;
  setMyPlayerId: (id: string) => void;
  setGamePhase: (phase: GamePhase | null, isLiar?: boolean | null) => void;
  setMyTopic: (topic: string) => void;
  setRoleRevealed: (v: boolean) => void;
  reset: () => void;
}

export const useRoomStore = create<RoomStore>((set) => ({
  room: null,
  gameState: null,
  myPlayerId: null,
  gamePhase: null,
  myTopic: null,
  roleRevealed: false,
  isLiar: null,
  setRoom: (room) => set({ room }),
  setGameState: (gameState) => set({ gameState }),
  setMyPlayerId: (id) => set({ myPlayerId: id }),
  setGamePhase: (phase, isLiar) => set({ gamePhase: phase, ...(isLiar !== undefined ? { isLiar } : {}) }),
  setMyTopic: (topic) => set({ myTopic: topic, roleRevealed: false }),
  setRoleRevealed: (v) => set({ roleRevealed: v }),
  reset: () => set({ room: null, gameState: null, myPlayerId: null, gamePhase: null, myTopic: null, roleRevealed: false, isLiar: null }),
}));

// Derived selectors
export const useMyPlayer = (): Player | null => {
  const { room, myPlayerId } = useRoomStore();
  if (!room || !myPlayerId) return null;
  return room.players.find((p) => p.id === myPlayerId) || null;
};

export const useIsHost = (): boolean => {
  const player = useMyPlayer();
  return player?.isHost ?? false;
};
