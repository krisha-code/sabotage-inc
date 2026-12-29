export type Player = {
  id: string;
  name: string;
  bot: boolean;
  online: boolean;
  withdrawn: boolean;
};
export type Snapshot = {
  type: "SNAPSHOT";
  revision: number;
  serverNow: number;
  room: {
    duration: number;
    phase: string;
    mode: string;
    code: string;
    match: number;
    shift: number;
    playerCount: number;
    deadline: number | null;
  };
  you: {
    id: string;
    name: string;
    isHost: boolean;
    tableNo: number;
    role: string;
    order: Order | null;
    submission: { stamp: string; backup: string } | null;
    vote: string | null;
    ready: boolean;
    missed: boolean;
  };
  table: {
    stickies: { source: string; target: string }[];
    players: Player[];
    desks: Desks;
    memo: string | null;
    filedCount: number;
    reports: Report[];
  };
  standings:
    | null
    | {
        rank: number;
        name: string;
        total: number;
        bonuses: number;
        withdrawn: boolean;
      }[];
  awards?: Record<string, string[]>;
  reveal: null | {
    replay: {
      order: Order;
      stamp: string | null;
      correct: string;
      jam: string | null;
      desk: string;
      memo: string | null;
      ordinary: number;
    }[];
    mission: string;
    accused: string | null;
    saboteur: string;
    tally: Record<string, number>;
    delivered: number;
    points: { base: number; bonus: number; total: number };
    total: number;
  };
};
export type Order = {
  reference: string;
  quantity: number;
  limit: number;
  day: string;
  batch: number;
  signed: boolean;
};
export type Desks = Record<string, string[]>;
export type Report = {
  desks: Desks;
  mistakes: Record<string, number>;
  backup: string;
  byLot: boolean;
  fixed: boolean;
  missed: number;
  delivered: boolean;
};
export type Send = (type: string, data?: Record<string, unknown>) => void;
