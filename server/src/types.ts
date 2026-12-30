export type RoomId = 'room-1' | 'room-2';

export interface RoomMeta {
  id: RoomId;
  name: string;
  subtitle: string;
}

export const ROOM_CONFIGS: RoomMeta[] = [
  { id: 'room-1', name: '竹林一號房', subtitle: '經典牌桌 #1・可入座打牌或旁觀聊天' },
  { id: 'room-2', name: '金龍二號房', subtitle: '經典牌桌 #2・可入座打牌或旁觀聊天' },
];

export const ROOM_IDS: RoomId[] = ROOM_CONFIGS.map((r) => r.id);

export type SeatKey = 'east' | 'south' | 'west' | 'north';

export const SEAT_ORDER: SeatKey[] = ['east', 'south', 'west', 'north'];

export const SEAT_LABELS: Record<SeatKey, string> = {
  east: '東風位',
  south: '南風位',
  west: '西風位',
  north: '北風位',
};

export const SEAT_SHORT_LABELS: Record<SeatKey, string> = {
  east: '東',
  south: '南',
  west: '西',
  north: '北',
};

export type GameStatus = 'waiting' | 'ready' | 'playing';

export type BotDifficulty = 'weak' | 'medium' | 'strong';

export const BOT_DIFFICULTY_LABELS: Record<BotDifficulty, string> = {
  weak: '弱',
  medium: '中',
  strong: '強',
};

export type StakesPresetId = '30_10' | '300_100' | '3000_1000';

export interface StakesConfig {
  id: StakesPresetId;
  base: number;
  tai: number;
  /** 該底台對應的初始開局底金 */
  initialChips: number;
  /** 籌碼輸光破產時，單次向牌友借款的預設金額 */
  loanAmount: number;
  label: string;
}

export const STAKES_PRESETS: Record<StakesPresetId, StakesConfig> = {
  '30_10': { id: '30_10', base: 30, tai: 10, initialChips: 1000, loanAmount: 500, label: '30 底 / 10 台' },
  '300_100': { id: '300_100', base: 300, tai: 100, initialChips: 10000, loanAmount: 5000, label: '300 底 / 100 台' },
  '3000_1000': {
    id: '3000_1000',
    base: 3000,
    tai: 1000,
    initialChips: 100000,
    loanAmount: 50000,
    label: '3000 底 / 1000 台',
  },
};

export const INITIAL_CHIPS = 1000;

export interface PlayerInfo {
  /** 跨重新整理保留的 sessionId（電腦為 bot_<seat>_<id>） */
  id: string;
  /** 目前連線中的 Socket.io ID（暫時斷線或電腦時為 null） */
  socketId: string | null;
  nickname: string;
  avatarColor: string;
  /** 角色插畫頭像 ID（12 位自選角色） */
  avatarId?: string;
  seat: SeatKey | null;
  isConnected: boolean;
  /** 玩家按「暫離」由電腦暫時代打中 */
  isAway?: boolean;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  inVoice: boolean;
  isMuted: boolean;
  /** 房長強制將非牌桌上（旁觀者）的麥克風靜音 */
  isHostMuted: boolean;
  isSpeaking: boolean;
  hasMic: boolean;
  joinedAt: number;
}

export interface LoanRequest {
  id: string;
  borrowerSeat: SeatKey;
  borrowerId: string;
  borrowerName: string;
  lenderSeat: SeatKey;
  lenderId: string;
  lenderName: string;
  amount: number;
  createdAt: number;
}

export interface TableEmojiEvent {
  id: string;
  senderId: string;
  senderName: string;
  seat: SeatKey | null;
  emoji: string;
  label: string;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  type: 'user' | 'system';
  senderId?: string;
  senderName?: string;
  avatarColor?: string;
  text: string;
  timestamp: number;
}

export interface RoomSummary {
  id: RoomId;
  name: string;
  subtitle: string;
  gameStatus: GameStatus;
  stakes: StakesConfig;
  hostName: string | null;
  seatedCount: number;
  humanSeatedCount: number;
  botCount: number;
  spectatorCount: number;
  onlineCount: number;
  voiceCount: number;
  seatedPlayers: Array<{
    seat: SeatKey;
    nickname: string;
    avatarColor: string;
    isBot?: boolean;
  }>;
}

export interface RoomSnapshot {
  roomId: RoomId;
  roomName: string;
  hostId: string | null;
  seats: Record<SeatKey, PlayerInfo | null>;
  players: PlayerInfo[];
  spectators: PlayerInfo[];
  gameStatus: GameStatus;
  stakes: StakesConfig;
  messages: ChatMessage[];
  startedBy?: string;
  startedAt?: number;
}

export interface AdminRoomDetail {
  roomId: RoomId;
  roomName: string;
  subtitle: string;
  gameStatus: GameStatus;
  stakes: StakesConfig;
  hostId: string | null;
  seats: Record<SeatKey, PlayerInfo | null>;
  spectators: PlayerInfo[];
  onlineCount: number;
  botCount: number;
  voiceCount: number;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}
