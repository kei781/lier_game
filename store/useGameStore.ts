import { create } from 'zustand';
import type { Message, Explanation, VoteStatus, GameResult } from '@/types/game';

interface GameStore {
  messages: Message[];
  explanations: Explanation[];
  currentTurn: number;
  round: number;
  turnOrder: string[];
  sidebarOpen: boolean;
  unreadExplanations: number;
  // Voting
  voteStatus: VoteStatus | null;
  voteTimeLeft: number;
  voteResult: Record<string, unknown> | null;
  gameResult: GameResult | null;
  addMessage: (msg: Message) => void;
  setExplanations: (exps: Explanation[]) => void;
  addExplanation: (exp: Explanation) => void;
  setTurnState: (turn: number, round: number, turnOrder: string[]) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setVoteStatus: (status: VoteStatus | null) => void;
  setVoteTimeLeft: (t: number) => void;
  setVoteResult: (result: Record<string, unknown> | null) => void;
  setGameResult: (result: GameResult | null) => void;
  reset: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  messages: [],
  explanations: [],
  currentTurn: 0,
  round: 1,
  turnOrder: [],
  sidebarOpen: false,
  unreadExplanations: 0,
  voteStatus: null,
  voteTimeLeft: 0,
  voteResult: null,
  gameResult: null,
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setExplanations: (exps) => set({ explanations: exps }),
  addExplanation: (exp) => set((s) => ({
    explanations: [...s.explanations, exp],
    unreadExplanations: s.sidebarOpen ? 0 : s.unreadExplanations + 1,
  })),
  setTurnState: (turn, round, turnOrder) => set({ currentTurn: turn, round, turnOrder }),
  toggleSidebar: () => {
    const wasOpen = get().sidebarOpen;
    set({ sidebarOpen: !wasOpen, unreadExplanations: wasOpen ? get().unreadExplanations : 0 });
  },
  setSidebarOpen: (open) => set({ sidebarOpen: open, unreadExplanations: open ? 0 : get().unreadExplanations }),
  setVoteStatus: (status) => set({ voteStatus: status }),
  setVoteTimeLeft: (t) => set({ voteTimeLeft: t }),
  setVoteResult: (result) => set({ voteResult: result }),
  setGameResult: (result) => set({ gameResult: result }),
  reset: () => set({
    messages: [], explanations: [], currentTurn: 0, round: 1, turnOrder: [],
    sidebarOpen: false, unreadExplanations: 0,
    voteStatus: null, voteTimeLeft: 0, voteResult: null, gameResult: null,
  }),
}));
