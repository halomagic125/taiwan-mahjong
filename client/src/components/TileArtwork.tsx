const GREEN = '#15803d';
const GREEN_LIGHT = '#22c55e';
const RED = '#dc2626';
const BLUE = '#1d4ed8';
const GOLD = '#d97706';

function PinDot({
  cx,
  cy,
  r,
  color,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={color} />
      <circle cx={cx} cy={cy} r={r * 0.66} fill="none" stroke="#fffbeb" strokeWidth={Math.max(1.1, r * 0.17)} />
      <circle cx={cx} cy={cy} r={r * 0.28} fill="#fffbeb" />
      <circle cx={cx} cy={cy} r={r * 0.14} fill={color} />
    </g>
  );
}

/** 繪製 1～9 筒 SVG 圖案 */
export function TongSvg({ rank }: { rank: number }) {
  if (rank === 1) {
    // 經典一筒（大餅花紋）
    const petals = [0, 45, 90, 135, 180, 225, 270, 315];
    return (
      <svg viewBox="0 0 44 60" className="h-[88%] w-[88%]" aria-label="一筒">
        <circle cx="22" cy="30" r="17.5" fill={GREEN} />
        <circle cx="22" cy="30" r="15.2" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeDasharray="3.2 2" />
        <circle cx="22" cy="30" r="12.2" fill="#fffbeb" />
        <circle cx="22" cy="30" r="10.5" fill={RED} />
        {petals.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x = 22 + Math.cos(rad) * 6.5;
          const y = 30 + Math.sin(rad) * 6.5;
          return <circle key={deg} cx={x} cy={y} r="1.7" fill="#fef3c7" />;
        })}
        <circle cx="22" cy="30" r="3.4" fill={BLUE} stroke="#fffbeb" strokeWidth="1.1" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 60" className="h-[90%] w-[90%]" aria-label={`${rank}筒`}>
      {rank === 2 && (
        <>
          <PinDot cx={22} cy={17} r={9.5} color={GREEN} />
          <PinDot cx={22} cy={43} r={9.5} color={BLUE} />
        </>
      )}

      {rank === 3 && (
        <>
          <PinDot cx={12} cy={13} r={7.5} color={BLUE} />
          <PinDot cx={22} cy={30} r={7.5} color={RED} />
          <PinDot cx={32} cy={47} r={7.5} color={GREEN} />
        </>
      )}

      {rank === 4 && (
        <>
          <PinDot cx={13} cy={17} r={8.2} color={BLUE} />
          <PinDot cx={31} cy={17} r={8.2} color={GREEN} />
          <PinDot cx={13} cy={43} r={8.2} color={GREEN} />
          <PinDot cx={31} cy={43} r={8.2} color={BLUE} />
        </>
      )}

      {rank === 5 && (
        <>
          <PinDot cx={12} cy={14} r={7.2} color={BLUE} />
          <PinDot cx={32} cy={14} r={7.2} color={GREEN} />
          <PinDot cx={22} cy={30} r={7.2} color={RED} />
          <PinDot cx={12} cy={46} r={7.2} color={GREEN} />
          <PinDot cx={32} cy={46} r={7.2} color={BLUE} />
        </>
      )}

      {rank === 6 && (
        <>
          <PinDot cx={13} cy={13} r={7.2} color={GREEN} />
          <PinDot cx={31} cy={13} r={7.2} color={GREEN} />
          <PinDot cx={13} cy={33} r={7.0} color={RED} />
          <PinDot cx={31} cy={33} r={7.0} color={RED} />
          <PinDot cx={13} cy={49} r={7.0} color={RED} />
          <PinDot cx={31} cy={49} r={7.0} color={RED} />
        </>
      )}

      {rank === 7 && (
        <>
          <PinDot cx={10.5} cy={10.5} r={5.8} color={GREEN} />
          <PinDot cx={22} cy={16} r={5.8} color={GREEN} />
          <PinDot cx={33.5} cy={21.5} r={5.8} color={GREEN} />
          <PinDot cx={13} cy={35.5} r={6.6} color={RED} />
          <PinDot cx={31} cy={35.5} r={6.6} color={RED} />
          <PinDot cx={13} cy={49.5} r={6.6} color={RED} />
          <PinDot cx={31} cy={49.5} r={6.6} color={RED} />
        </>
      )}

      {rank === 8 && (
        <>
          {[10, 23.3, 36.6, 50].map((cy) => (
            <g key={cy}>
              <PinDot cx={13} cy={cy} r={6} color={BLUE} />
              <PinDot cx={31} cy={cy} r={6} color={BLUE} />
            </g>
          ))}
        </>
      )}

      {rank === 9 && (
        <>
          {[10, 22, 34].map((cx) => (
            <g key={cx}>
              <PinDot cx={cx} cy={12} r={5.7} color={GREEN} />
              <PinDot cx={cx} cy={30} r={5.7} color={RED} />
              <PinDot cx={cx} cy={48} r={5.7} color={BLUE} />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

/** 繪製單根精緻竹節 */
function BambooStick({
  cx,
  cy,
  h,
  w = 6.2,
  color,
  rotate = 0,
}: {
  cx: number;
  cy: number;
  h: number;
  w?: number;
  color: string;
  rotate?: number;
}) {
  const halfH = h / 2;
  const halfW = w / 2;
  return (
    <g transform={rotate ? `rotate(${rotate} ${cx} ${cy})` : undefined}>
      {/* 竹身主幹 */}
      <rect
        x={cx - halfW * 0.78}
        y={cy - halfH + 1}
        width={w * 0.78}
        height={h - 2}
        rx={halfW * 0.7}
        fill={color}
      />
      {/* 上下竹節凸起 */}
      <rect x={cx - halfW} y={cy - halfH} width={w} height={Math.max(2.4, h * 0.17)} rx={1.6} fill={color} />
      <rect
        x={cx - halfW}
        y={cy + halfH - Math.max(2.4, h * 0.17)}
        width={w}
        height={Math.max(2.4, h * 0.17)}
        rx={1.6}
        fill={color}
      />
      {/* 中央竹節與白色反光線 */}
      <line x1={cx - halfW * 0.85} y1={cy} x2={cx + halfW * 0.85} y2={cy} stroke="#fffbeb" strokeWidth="1.35" />
      <line
        x1={cx}
        y1={cy - halfH + 3.2}
        x2={cx}
        y2={cy - 1.5}
        stroke="#fffbeb"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.7"
      />
      <line
        x1={cx}
        y1={cy + 1.5}
        x2={cx}
        y2={cy + halfH - 3.2}
        stroke="#fffbeb"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.7"
      />
    </g>
  );
}

/** 繪製 1～9 條 SVG 圖案（一條為經典小鳥／幺雞） */
export function TiaoSvg({ rank }: { rank: number }) {
  if (rank === 1) {
    // 經典一條（幺雞／翠綠麻雀）
    return (
      <svg viewBox="0 0 44 60" className="h-[90%] w-[90%]" aria-label="一條">
        {/* 尾羽（綠紅相間） */}
        <path d="M24 38 L37 49 L30 51 Z" fill={GREEN} />
        <path d="M22 40 L31 53 L24 53 Z" fill={RED} />
        <path d="M20 40 L18 53 L13 50 Z" fill={GREEN_LIGHT} />
        {/* 身體與翠綠翅膀 */}
        <ellipse cx="22" cy="31" rx="9.5" ry="12" fill={GREEN} />
        <path d="M16 25 Q26 24 29 36 Q21 39 15 33 Z" fill={GREEN_LIGHT} stroke="#fffbeb" strokeWidth="0.9" />
        {/* 胸口紅羽 */}
        <ellipse cx="16.5" cy="31" rx="3.4" ry="5.5" fill={RED} />
        {/* 頭部與紅冠 */}
        <circle cx="20" cy="16" r="6.2" fill={GREEN} />
        <path d="M17 10 Q21 5 25 10 Q22 12 17 10 Z" fill={RED} />
        {/* 鳥喙 */}
        <polygon points="14,15 8,17.5 14.5,19.5" fill={GOLD} />
        {/* 眼睛 */}
        <circle cx="18.2" cy="15.2" r="1.5" fill="#fffbeb" />
        <circle cx="17.8" cy="15.2" r="0.8" fill="#1c1917" />
        {/* 雙腳 */}
        <path d="M19 42 L18 49 M23 42 L24 49 M15 49 L21 49 M21 49 L27 49" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 60" className="h-[90%] w-[90%]" aria-label={`${rank}條`}>
      {rank === 2 && (
        <>
          <BambooStick cx={22} cy={17} h={21} w={7.5} color={BLUE} />
          <BambooStick cx={22} cy={43} h={21} w={7.5} color={GREEN} />
        </>
      )}

      {rank === 3 && (
        <>
          <BambooStick cx={22} cy={16} h={20} w={7} color={BLUE} />
          <BambooStick cx={13} cy={43} h={20} w={7} color={GREEN} />
          <BambooStick cx={31} cy={43} h={20} w={7} color={GREEN} />
        </>
      )}

      {rank === 4 && (
        <>
          <BambooStick cx={13} cy={16} h={20} w={7} color={BLUE} />
          <BambooStick cx={31} cy={16} h={20} w={7} color={GREEN} />
          <BambooStick cx={13} cy={44} h={20} w={7} color={GREEN} />
          <BambooStick cx={31} cy={44} h={20} w={7} color={BLUE} />
        </>
      )}

      {rank === 5 && (
        <>
          <BambooStick cx={11} cy={16} h={19} w={6.2} color={GREEN} />
          <BambooStick cx={33} cy={16} h={19} w={6.2} color={BLUE} />
          <BambooStick cx={22} cy={30} h={19} w={6.4} color={RED} />
          <BambooStick cx={11} cy={44} h={19} w={6.2} color={BLUE} />
          <BambooStick cx={33} cy={44} h={19} w={6.2} color={GREEN} />
        </>
      )}

      {rank === 6 && (
        <>
          {[11, 22, 33].map((cx) => (
            <g key={cx}>
              <BambooStick cx={cx} cy={16} h={20} w={6} color={GREEN} />
              <BambooStick cx={cx} cy={44} h={20} w={6} color={GREEN} />
            </g>
          ))}
        </>
      )}

      {rank === 7 && (
        <>
          <BambooStick cx={22} cy={11.5} h={14.5} w={5.8} color={RED} />
          <BambooStick cx={11} cy={30} h={14.5} w={5.6} color={BLUE} />
          <BambooStick cx={22} cy={30} h={14.5} w={5.6} color={GREEN} />
          <BambooStick cx={33} cy={30} h={14.5} w={5.6} color={BLUE} />
          <BambooStick cx={11} cy={48.5} h={14.5} w={5.6} color={GREEN} />
          <BambooStick cx={22} cy={48.5} h={14.5} w={5.6} color={BLUE} />
          <BambooStick cx={33} cy={48.5} h={14.5} w={5.6} color={GREEN} />
        </>
      )}

      {rank === 8 && (
        <>
          {/* 經典八條 M/W 對稱竹架 */}
          <BambooStick cx={10} cy={16} h={18} w={5.4} color={GREEN} />
          <BambooStick cx={34} cy={16} h={18} w={5.4} color={GREEN} />
          <BambooStick cx={17.5} cy={18} h={17} w={5.2} color={BLUE} rotate={-28} />
          <BambooStick cx={26.5} cy={18} h={17} w={5.2} color={BLUE} rotate={28} />
          <BambooStick cx={10} cy={44} h={18} w={5.4} color={GREEN} />
          <BambooStick cx={34} cy={44} h={18} w={5.4} color={GREEN} />
          <BambooStick cx={17.5} cy={42} h={17} w={5.2} color={BLUE} rotate={28} />
          <BambooStick cx={26.5} cy={42} h={17} w={5.2} color={BLUE} rotate={-28} />
        </>
      )}

      {rank === 9 && (
        <>
          {[11.5, 30, 48.5].map((cy) => (
            <g key={cy}>
              <BambooStick cx={10.5} cy={cy} h={14.5} w={5.4} color={GREEN} />
              <BambooStick cx={22} cy={cy} h={14.5} w={5.4} color={RED} />
              <BambooStick cx={33.5} cy={cy} h={14.5} w={5.4} color={BLUE} />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

/** 繪製三元牌（紅中、青發、白板雕花框）SVG 圖案 */
export function DragonSvg({ code }: { code: 'C' | 'F' | 'B' }) {
  if (code === 'B') {
    // 經典台灣麻將白板：精雕鈷藍雙重如意回紋框
    return (
      <svg viewBox="0 0 44 60" className="h-[92%] w-[92%]" aria-label="白板">
        {/* 外層主框 */}
        <rect x="5" y="6" width="34" height="48" rx="3" fill="none" stroke={BLUE} strokeWidth="2.4" />
        {/* 內層細框 */}
        <rect x="9.5" y="10.5" width="25" height="39" rx="1.5" fill="#ffffff" stroke={BLUE} strokeWidth="1.2" />
        {/* 四角傳統回紋雕飾 */}
        <path
          d="M5 13 H12 V6 M39 13 H32 V6 M5 47 H12 V54 M39 47 H32 V54"
          fill="none"
          stroke={BLUE}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* 四邊中央菱形點綴 */}
        <polygon points="22,6.2 24.5,8.4 22,10.6 19.5,8.4" fill={BLUE} />
        <polygon points="22,49.4 24.5,51.6 22,53.8 19.5,51.6" fill={BLUE} />
        <polygon points="5.2,30 7.4,27.5 9.6,30 7.4,32.5" fill={BLUE} />
        <polygon points="34.4,30 36.6,27.5 38.8,30 36.6,32.5" fill={BLUE} />
        {/* 內框微淡玉光線 */}
        <rect x="12" y="13" width="20" height="34" rx="1" fill="none" stroke="#93c5fd" strokeWidth="0.7" opacity="0.65" />
      </svg>
    );
  }

  if (code === 'C') {
    // 經典紅中：傳統朱紅龍紋書法雕印圖案
    return (
      <svg viewBox="0 0 44 60" className="h-[92%] w-[92%]" aria-label="紅中">
        {/* 淡金印章底紋 */}
        <rect x="5" y="6" width="34" height="48" rx="4" fill="none" stroke="#fca5a5" strokeWidth="1" opacity="0.55" />
        {/* 雕花「口」部（微弧傳統牌刻風格） */}
        <path
          d="M9.5 19.5 Q22 16 34.5 19.5 L32.2 35.5 Q22 38 11.8 35.5 Z"
          fill={RED}
        />
        <path
          d="M14.2 23.2 Q22 21.5 29.8 23.2 L28.4 31.8 Q22 33.2 15.6 31.8 Z"
          fill="#fffbeb"
        />
        {/* 貫穿中央的雄渾筆鋒豎畫 */}
        <path
          d="M19.2 9.5 Q22 7 25.2 9.5 L24.6 50.5 Q22 53.5 19.4 50.5 Z"
          fill={RED}
        />
        {/* 頂端筆頭與細膩金線高光 */}
        <path d="M17.5 11.2 Q22 8.2 26.5 11.2 L24.5 14 H19.5 Z" fill="#b91c1c" />
        <line x1="22" y1="11" x2="22" y2="49" stroke="#fde68a" strokeWidth="0.9" opacity="0.45" />
      </svg>
    );
  }

  // 經典青發：翠玉雕紋雙框＋元寶祥雲發財印記
  return (
    <svg viewBox="0 0 44 60" className="h-[92%] w-[92%]" aria-label="發財">
      {/* 翠綠古錢祥框 */}
      <rect x="4.5" y="5.5" width="35" height="49" rx="4" fill="none" stroke={GREEN} strokeWidth="1.4" opacity="0.55" />
      {/* 頂部金色聚寶微徽 */}
      <path d="M15 11.5 Q22 7.5 29 11.5 Q22 14.2 15 11.5 Z" fill={GOLD} opacity="0.9" />
      {/* 雄渾翠綠「發」雕字主體 */}
      <text
        x="22"
        y="40.5"
        textAnchor="middle"
        fill={GREEN}
        stroke="#064e3b"
        strokeWidth="0.6"
        fontSize="29"
        fontWeight="900"
        fontFamily="'Noto Sans TC', 'DFKai-SB', 'BiauKai', serif"
      >
        發
      </text>
      {/* 底部翡翠如意點綴 */}
      <path d="M11 49 Q16.5 46 22 49 Q27.5 46 33 49" fill="none" stroke={GREEN_LIGHT} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="22" cy="49.5" r="1.6" fill={GOLD} />
    </svg>
  );
}

/** 繪製八張花牌（春夏秋冬、梅蘭竹菊）：精緻圖案＋繁體字＋角落花號 1～4 */
export function FlowerSvg({ rank, label }: { rank: number; label: string }) {
  const isSeason = rank <= 4;
  const cornerNum = isSeason ? rank : rank - 4;
  const accent = isSeason ? RED : BLUE;
  const frameColor = isSeason ? '#f43f5e' : '#0284c7';

  return (
    <svg viewBox="0 0 44 60" className="h-[94%] w-[94%]" aria-label={label}>
      {/* 典雅花牌內邊框 */}
      <rect x="3" y="3.5" width="38" height="53" rx="3.5" fill="none" stroke={frameColor} strokeWidth="1.1" opacity="0.45" />

      {/* 左上角花號（四季紅 1-4、四君子藍 1-4） */}
      <text x="6.5" y="14" fill={accent} fontSize="10.5" fontWeight="900" fontFamily="sans-serif">
        {cornerNum}
      </text>

      {/* 右上角繁體花名 */}
      <text
        x="37.5"
        y="15.5"
        textAnchor="end"
        fill={accent}
        fontSize="12.5"
        fontWeight="900"
        fontFamily="'Noto Sans TC', serif"
      >
        {label}
      </text>

      {/* ===== 1. 春：粉嫩桃花盛開 ===== */}
      {rank === 1 && (
        <g transform="translate(0, 4)">
          <path d="M9 46 Q20 38 35 28" fill="none" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M22 36 Q28 42 35 44" fill="none" stroke={GREEN_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="32" cy="42" rx="4.5" ry="2.2" transform="rotate(20 32 42)" fill={GREEN} />
          {/* 五瓣櫻桃花 */}
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={20 + Math.cos(rad) * 5.8}
                cy={30 + Math.sin(rad) * 5.8}
                r="4.2"
                fill="#fb7185"
              />
            );
          })}
          <circle cx="20" cy="30" r="3" fill="#fde047" />
          {/* 旁邊小花苞 */}
          <circle cx="32" cy="25" r="3.4" fill="#f43f5e" />
          <circle cx="32" cy="25" r="1.4" fill="#fef08a" />
        </g>
      )}

      {/* ===== 2. 夏：碧水粉荷＋驕陽 ===== */}
      {rank === 2 && (
        <g transform="translate(0, 4)">
          {/* 夏日暖陽 */}
          <circle cx="13" cy="23" r="4.5" fill="#f59e0b" />
          {/* 碧綠荷葉 */}
          <ellipse cx="23" cy="43" rx="13" ry="4.5" fill={GREEN} />
          <path d="M10 48 Q16 45 22 48 Q28 45 34 48" fill="none" stroke="#0ea5e9" strokeWidth="1.6" strokeLinecap="round" />
          {/* 盛開粉紅蓮花 */}
          <path d="M23 39 Q13 33 15 24 Q20 27 23 39 Z" fill="#f472b6" />
          <path d="M23 39 Q33 33 31 24 Q26 27 23 39 Z" fill="#f472b6" />
          <path d="M23 39 Q18 28 23 20 Q28 28 23 39 Z" fill="#ec4899" />
          <circle cx="23" cy="34" r="2.2" fill="#fde047" />
        </g>
      )}

      {/* ===== 3. 秋：金紅楓葉 ===== */}
      {rank === 3 && (
        <g transform="translate(0, 4)">
          <path
            d="M22 18 L25 27 L34 24 L29 32 L36 37 L26 38 L27 44 L22 40 L17 44 L18 38 L8 37 L15 32 L10 24 L19 27 Z"
            fill="#ea580c"
            stroke="#9a3412"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path d="M22 22 L22 48 M22 33 L13 27 M22 33 L31 27 M22 36 L13 36 M22 36 L31 36" stroke="#fed7aa" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      )}

      {/* ===== 4. 冬：冰藍六角雪花 ===== */}
      {rank === 4 && (
        <g transform="translate(0, 4)">
          {[0, 60, 120].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 22 33)`}>
              <line x1="22" y1="19" x2="22" y2="47" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M18.5 23 L22 26 L25.5 23 M18.5 43 L22 40 L25.5 43" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
          <circle cx="22" cy="33" r="3.4" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.6" />
        </g>
      )}

      {/* ===== 5. 梅：紅梅傲雪枝 ===== */}
      {rank === 5 && (
        <g transform="translate(0, 4)">
          <path d="M8 47 Q17 36 25 32 T36 21" fill="none" stroke="#57534e" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M20 35 L13 25" fill="none" stroke="#57534e" strokeWidth="2" strokeLinecap="round" />
          {/* 主梅花（五圓瓣紅梅） */}
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle key={deg} cx={26 + Math.cos(rad) * 5.2} cy={31 + Math.sin(rad) * 5.2} r="3.6" fill={RED} />
            );
          })}
          <circle cx="26" cy="31" r="2.4" fill="#fde047" />
          {/* 側枝小梅 */}
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle key={deg} cx={13 + Math.cos(rad) * 3.4} cy={24 + Math.sin(rad) * 3.4} r="2.4" fill="#e11d48" />
            );
          })}
          <circle cx="13" cy="24" r="1.5" fill="#fef08a" />
        </g>
      )}

      {/* ===== 6. 蘭：幽谷紫蘭 ===== */}
      {rank === 6 && (
        <g transform="translate(0, 4)">
          {/* 飄逸蘭葉 */}
          <path d="M22 48 Q11 36 9 23" fill="none" stroke={GREEN} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M22 48 Q33 36 35 25" fill="none" stroke={GREEN} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M22 48 Q19 34 22 22" fill="none" stroke={GREEN_LIGHT} strokeWidth="2" strokeLinecap="round" />
          {/* 典雅紫蘭花瓣 */}
          <ellipse cx="22" cy="23" rx="3" ry="5.5" fill="#7c3aed" />
          <ellipse cx="16.5" cy="27.5" rx="5" ry="2.6" transform="rotate(-25 16.5 27.5)" fill="#8b5cf6" />
          <ellipse cx="27.5" cy="27.5" rx="5" ry="2.6" transform="rotate(25 27.5 27.5)" fill="#8b5cf6" />
          <ellipse cx="22" cy="31" rx="3.2" ry="4" fill="#c084fc" />
          <circle cx="22" cy="27.5" r="2" fill="#fde047" />
        </g>
      )}

      {/* ===== 7. 竹：青翠君子竹 ===== */}
      {rank === 7 && (
        <g transform="translate(0, 4)">
          <BambooStick cx={17} cy={34} h={28} w={5.2} color={GREEN} />
          <BambooStick cx={27} cy={36} h={24} w={4.8} color={GREEN_LIGHT} />
          {/* 飄逸竹葉 */}
          <path d="M17 26 Q8 22 7 18 Q13 20 17 26 Z" fill={GREEN} />
          <path d="M17 31 Q8 31 6 27 Q12 27 17 31 Z" fill={GREEN_LIGHT} />
          <path d="M27 28 Q35 23 37 19 Q31 21 27 28 Z" fill={GREEN} />
          <path d="M27 33 Q35 33 37 29 Q32 29 27 33 Z" fill={GREEN_LIGHT} />
        </g>
      )}

      {/* ===== 8. 菊：金秋菊花 ===== */}
      {rank === 8 && (
        <g transform="translate(0, 4)">
          {/* 綠莖與菊葉 */}
          <line x1="22" y1="35" x2="22" y2="49" stroke={GREEN} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="16" cy="43" rx="4.5" ry="2.3" transform="rotate(-25 16 43)" fill={GREEN} />
          <ellipse cx="28" cy="44" rx="4.5" ry="2.3" transform="rotate(25 28 44)" fill={GREEN} />
          {/* 層層金色菊花瓣 */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <ellipse
              key={deg}
              cx="22"
              cy="22"
              rx="2.1"
              ry="6.8"
              transform={`rotate(${deg} 22 29)`}
              fill={deg % 60 === 0 ? '#f59e0b' : '#facc15'}
            />
          ))}
          <circle cx="22" cy="29" r="4" fill="#d97706" />
          <circle cx="22" cy="29" r="2" fill="#fef08a" />
        </g>
      )}
    </svg>
  );
}

