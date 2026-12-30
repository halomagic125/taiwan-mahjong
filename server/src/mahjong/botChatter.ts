import type { BotDifficulty, PlayerInfo, SeatKey } from '../types.js';
import type { GameEventLog } from './engine.js';
import { getTileCatchphrase } from './tileVoiceLines.js';

export type ChatterTrigger =
  | 'deal'
  | 'flower'
  | 'discard'
  | 'chi'
  | 'pong'
  | 'kong'
  | 'self_win'
  | 'other_win'
  | 'liuju';

const LINES: Record<BotDifficulty, Record<ChatterTrigger, string[]>> = {
  weak: {
    deal: [
      '這把牌長得好像很厲害，但我其實看不太懂哈哈',
      '先說好喔，這局不准欺負新手！',
      '我先隨便摸，胡了算我賽到嘿嘿',
    ],
    flower: [
      '欸又有花！花很多會直接贏嗎？',
      '補花補起來～感覺今天運氣爆棚！',
      '花花世界，許願補一張好牌！',
    ],
    discard: [
      '這張長得最不順眼，先丟出去再說',
      '拜託不要碰我這張啦，我好不容易選的',
      '隨便打一張，應該不會放槍吧...應該吧？',
      '你們怎麼都打這麼快，等等我啦！',
      '這張留著好像也沒用，送給有緣人',
    ],
    chi: [
      '吃起來吃起來！看到能吃我就先吃了！',
      '嘿嘿這張剛好可以吃，氣勢不能輸！',
    ],
    pong: [
      '碰！看到能碰我就手癢忍不住哈哈',
      '先碰再說，反正少一張算一張！',
    ],
    kong: [
      '槓！雖然還沒想好要胡什麼，先槓就對了！',
      '哇四張一樣耶！開槓開槓！',
    ],
    self_win: [
      '蛤？！我這樣居然胡了？！太扯了吧哈哈哈哈！',
      '亂拳打死老師傅！各位老闆承讓承讓～',
    ],
    other_win: [
      '哇靠居然被胡了，早知道剛剛打另一張！',
      '太誇張了吧，手氣怎麼這麼好！',
      '可惡，下一把我要開始認真了！',
    ],
    liuju: [
      '呼～還好流局，剛剛超怕放槍的',
      '大家都在摸魚嗎，居然流局了哈哈',
    ],
  },

  medium: {
    deal: [
      '各位抓穩囉，這把準備開胡！',
      '來來來，摸一圈暖暖手～',
      '這起手牌有點順喔，看我表演',
    ],
    flower: [
      '補花！台數先偷偷加上去再說',
      '花牌一直來，這把注定要自摸了啦',
      '感謝補花，好牌快快來！',
    ],
    discard: [
      '打這張試試水溫，看誰要吃？',
      '這牌河怎麼越看越毛...先打張熟張壓壓驚',
      '上家別一直扣我牌啊，放一張下來嘛！',
      '聽牌了沒啊各位？我快準備好了喔',
      '這張很安全啦，大家放心（大概）',
      '手牌卡卡的，先拆一張出去轉運',
    ],
    chi: [
      '吃！下家不客氣先收下了～',
      '謝謝上家餵牌，這張吃得真舒服！',
    ],
    pong: [
      '碰！這張我等好久了，謝謝老闆！',
      '碰起來！這把節奏要加速囉',
    ],
    kong: [
      '開槓！送大家一個驚喜，順便補張好牌',
      '槓上開花預備備！各位小心喔',
    ],
    self_win: [
      '胡了胡了！這張我盯超久的哈哈，謝謝各位老闆！',
      '這就是穩健牌風的勝利！承讓啦～',
    ],
    other_win: [
      '哎呀被搶先一步，我明明也快聽了！',
      '居然胡這張，算你狠！下一把討回來',
      '水啦這把算你贏，下局別跑！',
    ],
    liuju: [
      '大家防守這麼嚴喔，居然流局了',
      '沒人要衝嗎？這局打得真保守哈哈',
    ],
  },

  strong: {
    deal: [
      '這把起手有點東西，各位小心荷包喔',
      '先講好，等一下輸了不准拔網路線',
      '看來這桌只有我一個真正會打牌？',
    ],
    flower: [
      '又補花？系統都在幫我加台數了',
      '花牌送分題，這把底台直接起跳',
      '補花而已，等等讓你們看什麼叫真正的大牌',
    ],
    discard: [
      '這張打出來你們敢要嗎？來吃啊',
      '牌河都讀穿了，這張穩得跟山一樣',
      '慢慢摸沒關係，反正最後都是我自摸',
      '別想騙我打生張，我可是讀牌河的高手',
      '這張送你們，看誰敢收',
      '有人副露這麼多，是在暗示我不要打中張嗎？笑死',
    ],
    chi: [
      '這張吃下來，各位可以準備算台數了',
      '謝啦，正好缺這一口，節奏全在我手上',
    ],
    pong: [
      '碰！不好意思，這局我先接管了',
      '這張還敢打出來？當然直接碰下去！',
    ],
    kong: [
      '開槓！手牌越打越順，你們撐得住嗎？',
      '槓！準備見證什麼叫做槓上開花',
    ],
    self_win: [
      '收工！就說了叫你們小心荷包吧 😎',
      '不好意思，這就是雀神的實力，下一把繼續電！',
    ],
    other_win: [
      '嘖，這把純粹運氣好而已，算你賽到',
      '失策失策，下把絕對不給你機會',
      '居然被搶胡...好，下一局我要開真格了',
    ],
    liuju: [
      '算你們命大，剛剛差一張就要收割全場了',
      '這局大家縮得真快，下局別躲喔',
    ],
  },
};

const HUMAN_REPLY_BY_KEYWORD: Array<{ keywords: string[]; replies: Record<BotDifficulty, string[]> }> = [
  {
    keywords: ['作弊', '偷看', '外掛', '透視', '開掛'],
    replies: {
      weak: ['我連自己的牌都看不太懂了，哪有可能偷看啦哈哈', '冤枉啊！我真的都瞎打的！'],
      medium: ['天地良心，我只看桌面牌河而已喔！', '沒偷看啦，純粹是你出牌太好猜哈哈'],
      strong: ['笑死，輸了就說我偷看？讀牌河是基本功好嗎', '程式碼都鎖死我看不到你手牌，輸了就認吧 😎'],
    },
  },
  {
    keywords: ['自摸', '胡', '贏', '聽牌', '聽了'],
    replies: {
      weak: ['真的假的？！那我現在開始隨便亂躲好了', '不要嚇我啦，我心臟很小顆！'],
      medium: ['少來這套心理戰，你一定還沒聽！', '真的聽了喔？那我要開始扣牌了哈哈'],
      strong: ['嘴這麼硬，有本事這把自摸給我看啊！', '聽牌了？巧了，我也在等最後一張'],
    },
  },
  {
    keywords: ['慢', '快點', '睡著', '想太久'],
    replies: {
      weak: ['拍謝啦我在數這張到底是幾條...', '別催別催，越催我越會放槍喔！'],
      medium: ['思考一下牌效嘛，急什麼～', '好啦好啦馬上出，給點尊重！'],
      strong: ['高手出牌講究精準，急的人通常先放槍', '催什麼？等一下放槍給我你別哭'],
    },
  },
  {
    keywords: ['強', '厲害', '雀神', '高手'],
    replies: {
      weak: ['你在誇我嗎？雖然我是菜鳥但我很開心！', '過獎過獎，其實我都是憑感覺按的'],
      medium: ['哈哈謝謝誇獎，大家切磋切磋啦', '還好還好，今天手氣剛好不錯'],
      strong: ['基本操作而已，不用太崇拜我 😎', '客氣了，等我這把連莊再誇我吧'],
    },
  },
];

const GENERIC_HUMAN_REPLIES: Record<BotDifficulty, string[]> = {
  weak: [
    '哈哈真的喔，我都專心看牌沒注意！',
    '打麻將就是要邊聊邊打才好玩啦～',
    '欸不要一直聊天害我忘記要打哪張啦！',
  ],
  medium: [
    '先打牌啦，嘴炮不能當台數算喔哈哈',
    '講這麼多，待會可別放槍給我啊！',
    '哈哈牌桌氣氛就是要這麼熱鬧才對味',
  ],
  strong: [
    '聊天歸聊天，放槍我可不會手軟喔',
    '想用聊天分散我注意力？這招對雀神沒用',
    '少說兩句，專心看我等一下怎麼胡牌比較實在',
  ],
};

export interface BotChatterDeps {
  getBots: () => PlayerInfo[];
  getBotAtSeat: (seat: SeatKey) => PlayerInfo | null;
  sendBotMessage: (bot: PlayerInfo, text: string) => void;
}

export class BotChatter {
  private deps: BotChatterDeps;
  private lastGlobalChatAt = 0;
  private lastBotChatAt = new Map<string, number>();
  private lastUsedLine = new Map<string, string>();
  private pendingTimers = new Set<NodeJS.Timeout>();

  constructor(deps: BotChatterDeps) {
    this.deps = deps;
  }

  public clearAll(): void {
    for (const t of this.pendingTimers) {
      clearTimeout(t);
    }
    this.pendingTimers.clear();
  }

  private pickLine(bot: PlayerInfo, pool: string[]): string | null {
    if (pool.length === 0) return null;
    const prev = this.lastUsedLine.get(bot.id);
    const filtered = pool.length > 1 ? pool.filter((l) => l !== prev) : pool;
    const chosen = filtered[Math.floor(Math.random() * filtered.length)];
    this.lastUsedLine.set(bot.id, chosen);
    return chosen;
  }

  private scheduleSpeak(bot: PlayerInfo, text: string, delayMs: number, ignoreGlobalCooldown = false): void {
    const now = Date.now();
    if (!ignoreGlobalCooldown && now - this.lastGlobalChatAt < 3200) return;
    const lastOwn = this.lastBotChatAt.get(bot.id) ?? 0;
    if (!ignoreGlobalCooldown && now - lastOwn < 5500) return;

    this.lastGlobalChatAt = now + delayMs;
    this.lastBotChatAt.set(bot.id, now + delayMs);

    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      // 確認該電腦仍在桌上
      const stillHere = this.deps.getBots().some((b) => b.id === bot.id);
      if (!stillHere) return;
      this.deps.sendBotMessage(bot, text);
    }, delayMs);

    this.pendingTimers.add(timer);
  }

  /** 依據牌局事件觸發電腦垃圾話 */
  public onGameEvent(event: GameEventLog): void {
    const bots = this.deps.getBots();
    if (bots.length === 0) return;

    // 1. 開局打招呼／嗆聲（挑 1 位電腦發言）
    if (event.type === 'deal') {
      const speaker = bots[Math.floor(Math.random() * bots.length)];
      const diff = speaker.botDifficulty ?? 'medium';
      const line = this.pickLine(speaker, LINES[diff].deal);
      if (line) this.scheduleSpeak(speaker, line, 600 + Math.floor(Math.random() * 600), true);
      return;
    }

    // 2. 流局感言
    if (event.type === 'liuju') {
      const speaker = bots[Math.floor(Math.random() * bots.length)];
      const diff = speaker.botDifficulty ?? 'medium';
      const line = this.pickLine(speaker, LINES[diff].liuju);
      if (line) this.scheduleSpeak(speaker, line, 700, true);
      return;
    }

    // 3. 胡牌／自摸：贏家電腦炫耀，或他家電腦不服氣回嗆
    if (event.type === 'hu' || event.type === 'zimo') {
      const winnerBot = event.seat ? this.deps.getBotAtSeat(event.seat) : null;
      if (winnerBot) {
        const diff = winnerBot.botDifficulty ?? 'medium';
        const line = this.pickLine(winnerBot, LINES[diff].self_win);
        if (line) this.scheduleSpeak(winnerBot, line, 800, true);
      } else {
        // 真人胡牌，隨機挑一位電腦喊冤或嗆聲
        const speaker = bots[Math.floor(Math.random() * bots.length)];
        const diff = speaker.botDifficulty ?? 'medium';
        const line = this.pickLine(speaker, LINES[diff].other_win);
        if (line) this.scheduleSpeak(speaker, line, 900, true);
      }
      return;
    }

    // 4. 電腦自己補花、吃、碰、槓
    if (event.seat) {
      const actorBot = this.deps.getBotAtSeat(event.seat);
      if (!actorBot) return;
      const diff = actorBot.botDifficulty ?? 'medium';

      if (event.type === 'flower' && Math.random() < 0.65) {
        const line = this.pickLine(actorBot, LINES[diff].flower);
        if (line) this.scheduleSpeak(actorBot, line, 450);
        return;
      }

      if ((event.type === 'chi' || event.type === 'pong' || event.type === 'kong') && Math.random() < 0.72) {
        const line = this.pickLine(actorBot, LINES[diff][event.type]);
        if (line) this.scheduleSpeak(actorBot, line, 500);
        return;
      }

      // 5. 電腦出牌：優先講出每張牌專屬的台灣特色台詞（如南風「打掉困難啦！」、西風「塞吼哩！」），偶爾穿插一般垃圾話
      if (event.type === 'discard') {
        if (event.tile && Math.random() < 0.78) {
          this.scheduleSpeak(actorBot, getTileCatchphrase(event.tile.code), 260, true);
        } else if (Math.random() < 0.32) {
          const line = this.pickLine(actorBot, LINES[diff].discard);
          if (line) this.scheduleSpeak(actorBot, line, 400);
        }
      }
    }
  }

  /** 真人玩家在聊天室發言時，隨機由一位電腦幽默回嘴 */
  public onHumanChat(text: string): void {
    const bots = this.deps.getBots();
    if (bots.length === 0) return;

    const lower = text.toLowerCase();
    const matched = HUMAN_REPLY_BY_KEYWORD.find((rule) =>
      rule.keywords.some((kw) => lower.includes(kw)),
    );

    // 若命中關鍵字（如「作弊」「自摸」「快點」）回覆機率高（85%）；一般聊天約 45%
    const replyChance = matched ? 0.85 : 0.45;
    if (Math.random() > replyChance) return;

    const speaker = bots[Math.floor(Math.random() * bots.length)];
    const diff = speaker.botDifficulty ?? 'medium';
    const pool = matched ? matched.replies[diff] : GENERIC_HUMAN_REPLIES[diff];
    const line = this.pickLine(speaker, pool);
    if (!line) return;

    this.scheduleSpeak(speaker, line, 1100 + Math.floor(Math.random() * 1100));
  }
}
