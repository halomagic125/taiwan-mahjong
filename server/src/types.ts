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

export interface CharacterPreset {
  id: string;
  name: string;
  title: string;
  color: string;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  // 御姐／個性美女（4 位）
  { id: 'manni', name: '曼妮', title: '性感御姐', color: '#be123c' },
  { id: 'linqing', name: '林晴', title: '幹練秘書', color: '#334155' },
  { id: 'akaili', name: '阿凱莉', title: '帥氣短髮', color: '#9f1239' },
  { id: 'vivian', name: 'Vivian', title: 'DJ女孩', color: '#4f46e5' },
  // 甜心／少女（5 位）
  { id: 'jiuer', name: '九兒', title: '國風少女', color: '#b45309' },
  { id: 'mika', name: 'Mika', title: '電競甜妹', color: '#db2777' },
  { id: 'xiaoya', name: '小雅', title: '清新學姐', color: '#0d9488' },
  { id: 'lele', name: '樂樂', title: '甜心啦啦隊', color: '#e11d48' },
  { id: 'xiaomi', name: '小米', title: '活力萌妹', color: '#ec4899' },
  // 帥哥／型男（5 位）
  { id: 'guchenghan', name: '顧承翰', title: '斯文總裁', color: '#1e3a8a' },
  { id: 'junxi', name: '俊熙', title: '韓系歐巴', color: '#64748b' },
  { id: 'azhe', name: '阿哲', title: '暖男廚師', color: '#0f766e' },
  { id: 'ken', name: 'Ken', title: '街舞潮男', color: '#3f3f46' },
  { id: 'ahai', name: '阿海', title: '陽光浪男', color: '#0284c7' },
  // 猛男／硬漢（4 位）
  { id: 'atie', name: '阿鐵', title: '健身猛男', color: '#b45309' },
  { id: 'ahu', name: '阿虎', title: '痞帥型男', color: '#7f1d1d' },
  { id: 'xiaogang', name: '小剛', title: '熱血悍將', color: '#dc2626' },
  { id: 'dafu', name: '大福', title: '福氣笑將', color: '#ea580c' },
];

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
    avatarId?: string;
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
