import { useEffect, useState } from 'react';
import { getCharacterAvatar } from '../utils/avatars';

interface AvatarPortraitProps {
  avatarId?: string | null;
  nickname?: string;
  avatarColor?: string;
  isBot?: boolean;
  /** 'circle' 用於牌桌與頂部圓形頭像；'card' 用於選角畫面的半身立繪卡片 */
  shape?: 'circle' | 'card';
  className?: string;
}

/**
 * 18 位真人質感角色頭像元件（涵蓋辣妹、高冷美女、性感辣美、斯文／陽光帥哥、爆肌猛男）
 * 支援真人玩家與補位電腦皆顯示高畫質人物肖像；若圖片載入失敗則自動退回立體漸層插畫
 */
export function AvatarPortrait({
  avatarId,
  nickname,
  isBot = false,
  shape = 'circle',
  className = 'h-12 w-12',
}: AvatarPortraitProps) {
  const char = getCharacterAvatar(avatarId);
  const gradId = `av_bg_${char.id}`;
  const skinGradId = `av_skin_${char.id}`;
  const hairGradId = `av_hair_${char.id}`;
  const outfitGradId = `av_outfit_${char.id}`;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [char.imageUrl]);

  const showPhoto = Boolean(char.imageUrl) && !imgFailed;

  const titleText = nickname
    ? `${nickname}${isBot ? '（電腦代打角色）' : ''}（${char.title}・${char.name}）`
    : `${char.title}・${char.name}`;

  const radiusClass = shape === 'card' ? 'rounded-xl' : 'rounded-full';

  return (
    <div
      title={titleText}
      style={{
        background: `linear-gradient(135deg, ${char.bgGradient[0]}, ${char.bgGradient[1]})`,
      }}
      className={`${className} relative inline-flex shrink-0 items-center justify-center overflow-hidden ${radiusClass} shadow-md shadow-black/50`}
    >
      {showPhoto ? (
        <>
          <img
            src={char.imageUrl}
            alt={titleText}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setImgFailed(true)}
            className="h-full w-full select-none object-cover object-top"
          />
          {/* 微光立體質感內框 */}
          <span className={`pointer-events-none absolute inset-0 ${radiusClass} ring-1 ring-inset ring-white/25`} />
        </>
      ) : (
        <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <radialGradient id={gradId} cx="32%" cy="24%" r="80%">
            <stop offset="0%" stopColor={char.bgGradient[0]} />
            <stop offset="100%" stopColor={char.bgGradient[1]} />
          </radialGradient>
          <radialGradient id={skinGradId} cx="42%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fff3e8" />
            <stop offset="55%" stopColor={char.skin} />
            <stop offset="100%" stopColor="#c9977a" />
          </radialGradient>
          <linearGradient id={hairGradId} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor={char.hairHighlight} />
            <stop offset="40%" stopColor={char.hair} />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
          <linearGradient id={outfitGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={char.outfit} />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
        </defs>

        {/* 背景漸層與景深柔光散景 */}
        <rect width="100" height="100" fill={`url(#${gradId})`} />
        <circle cx="20" cy="22" r="18" fill="#ffffff" fillOpacity="0.14" />
        <circle cx="82" cy="26" r="12" fill={char.outfitAccent} fillOpacity="0.18" />
        <circle cx="84" cy="82" r="28" fill="#000000" fillOpacity="0.28" />
        <circle cx="16" cy="74" r="9" fill="#ffffff" fillOpacity="0.08" />

        {/* 後層頭髮 */}
        {char.gender === 'female' && char.hairStyle === 'wavy' && (
          <path
            d="M17 42 C12 62, 14 84, 22 98 L78 98 C86 84, 88 62, 83 42 C80 18, 66 10, 50 10 C34 10, 20 18, 17 42 Z"
            fill={char.hair}
          />
        )}
        {char.gender === 'female' && char.hairStyle === 'straight' && (
          <path
            d="M20 38 L17 98 L83 98 L80 38 C78 16, 65 10, 50 10 C35 10, 22 16, 20 38 Z"
            fill={char.hair}
          />
        )}
        {char.gender === 'female' && char.hairStyle === 'ponytail' && (
          <>
            <path d="M68 20 C88 22, 94 46, 86 72 C79 62, 74 44, 66 34 Z" fill={char.hair} />
            <ellipse cx="50" cy="36" rx="28" ry="26" fill={char.hair} />
          </>
        )}
        {char.gender === 'female' && char.hairStyle === 'bob' && (
          <path
            d="M21 40 C18 58, 22 72, 30 76 L70 76 C78 72, 82 58, 79 40 C77 18, 65 11, 50 11 C35 11, 23 18, 21 40 Z"
            fill={char.hair}
          />
        )}
        {char.gender === 'female' && char.hairStyle === 'updo' && (
          <>
            <circle cx="50" cy="14" r="13" fill={char.hair} />
            <ellipse cx="50" cy="37" rx="27" ry="24" fill={char.hair} />
            {char.accessory === 'hairpin' && (
              <>
                <line x1="34" y1="16" x2="72" y2="9" stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="72" cy="9" r="3.2" fill="#fde047" />
                <circle cx="73" cy="15" r="1.8" fill="#f43f5e" />
              </>
            )}
          </>
        )}
        {char.gender === 'male' && char.hairStyle === 'wolf' && (
          <path d="M24 44 L19 74 L30 68 L70 68 L81 74 L76 44 Z" fill={char.hair} />
        )}

        {/* 頸部與肩膀身體（立體漸層陰影） */}
        <rect x="43" y="61" width="14" height="14" rx="5" fill={`url(#${skinGradId})`} />
        <ellipse cx="50" cy="66" rx="7.5" ry="3.5" fill="#000000" fillOpacity="0.18" />
        {char.gender === 'male' && char.muscular ? (
          <>
            {/* 爆肌猛男：寬厚斜方肌、立體胸肌與健美手臂線條 */}
            <path d="M5 100 C7 73, 24 67, 50 67 C76 67, 93 73, 95 100 Z" fill={`url(#${skinGradId})`} />
            {/* 立體胸大肌與中線陰影 */}
            <path
              d="M24 89 Q37 95 49 87 M51 87 Q63 95 76 89 M50 75 L50 96"
              fill="none"
              stroke="#7c4a32"
              strokeOpacity="0.45"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            {/* 三角肌與胸肌高光 */}
            <ellipse cx="36" cy="83" rx="9" ry="4.5" fill="#ffffff" fillOpacity="0.16" />
            <ellipse cx="64" cy="83" rx="9" ry="4.5" fill="#ffffff" fillOpacity="0.16" />
            <ellipse cx="16" cy="84" rx="6" ry="9" fill="#ffffff" fillOpacity="0.1" />
            <ellipse cx="84" cy="84" rx="6" ry="9" fill="#ffffff" fillOpacity="0.1" />
            {/* 低挖背健身背心邊條（依角色區分） */}
            {char.id !== 'muscle_2' && (
              <path
                d="M27 100 L31 72 L37 72 L40 88 L50 91 L60 88 L63 72 L69 72 L73 100 Z"
                fill={`url(#${outfitGradId})`}
                fillOpacity="0.92"
              />
            )}
          </>
        ) : char.gender === 'male' ? (
          <>
            <path d="M12 100 C14 78, 28 71, 50 71 C72 71, 86 78, 88 100 Z" fill={`url(#${outfitGradId})`} />
            <path d="M39 71 L50 87 L61 71 Z" fill="#f8fafc" />
            <path d="M33 73 L46 89 L42 94 L29 77 Z" fill="#ffffff" fillOpacity="0.08" />
            <path d="M67 73 L54 89 L58 94 L71 77 Z" fill="#ffffff" fillOpacity="0.08" />
            {char.accessory === 'tie' && (
              <path d="M48 74 L52 74 L53 96 L50 100 L47 96 Z" fill={char.outfitAccent} />
            )}
            {char.accessory === 'necklace' && (
              <path d="M39 74 Q50 83 61 74" fill="none" stroke={char.outfitAccent} strokeWidth="2.2" />
            )}
          </>
        ) : char.curvy ? (
          <>
            {/* 性感火辣／薄紗若隱若現御姐肩胸與深 V 禮服剪影 */}
            <path d="M14 100 C16 78, 30 72, 50 72 C70 72, 84 78, 86 100 Z" fill={`url(#${skinGradId})`} />
            {char.sheer && (
              <path
                d="M14 100 C16 78, 30 72, 50 72 C70 72, 84 78, 86 100 Z"
                fill="#18181b"
                fillOpacity="0.32"
              />
            )}
            {/* 豐滿立體胸型高光與深 V 華麗剪裁 */}
            <path
              d="M15 100 C16 83, 27 77, 38 78 L50 93 L62 78 C73 77, 84 83, 85 100 Z"
              fill={char.outfit}
              fillOpacity={char.sheer ? '0.72' : '1'}
            />
            <path
              d="M38 78 Q44 88 50 93 Q56 88 62 78"
              fill="none"
              stroke={char.outfitAccent}
              strokeWidth="2.2"
            />
            <path
              d="M27 89 Q37 96 47 90 M53 90 Q63 96 73 89"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.22"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <ellipse cx="36" cy="87" rx="6" ry="3.2" fill="#ffffff" fillOpacity="0.16" />
            <ellipse cx="64" cy="87" rx="6" ry="3.2" fill="#ffffff" fillOpacity="0.16" />
            {/* 鎖骨線條 */}
            <path d="M36 74 Q43 76 47 74 M53 74 Q57 76 64 74" fill="none" stroke="#c88a70" strokeWidth="1.2" opacity="0.65" />
          </>
        ) : (
          <>
            {/* 辣妹／高冷美女服裝 */}
            <path d="M16 100 C18 79, 30 73, 50 73 C70 73, 82 79, 84 100 Z" fill={char.skin} />
            <path
              d="M18 100 C19 84, 30 79, 41 79 L50 86 L59 79 C70 79, 81 84, 82 100 Z"
              fill={char.outfit}
            />
            <path d="M41 79 L50 86 L59 79" fill="none" stroke={char.outfitAccent} strokeWidth="2" />
          </>
        )}

        {/* 頸鍊 / 頸飾 */}
        {char.accessory === 'choker' && (
          <rect x="42" y="67" width="16" height="3.2" rx="1.5" fill="#18181b" />
        )}
        {char.accessory === 'necklace' && char.gender === 'female' && (
          <>
            <path d="M39 74 Q50 82 61 74" fill="none" stroke={char.outfitAccent} strokeWidth="1.8" />
            <circle cx="50" cy="81" r="2.2" fill={char.outfitAccent} />
          </>
        )}

        {/* 耳朵與耳飾 */}
        <circle cx="28" cy="48" r="4.5" fill={char.skin} />
        <circle cx="72" cy="48" r="4.5" fill={char.skin} />
        {char.accessory === 'gold_hoops' && (
          <>
            <circle cx="27" cy="54" r="4.2" fill="none" stroke="#facc15" strokeWidth="2" />
            <circle cx="73" cy="54" r="4.2" fill="none" stroke="#facc15" strokeWidth="2" />
          </>
        )}
        {char.accessory === 'pearl_drops' && (
          <>
            <circle cx="27.5" cy="54" r="2.4" fill="#f8fafc" />
            <circle cx="72.5" cy="54" r="2.4" fill="#f8fafc" />
          </>
        )}
        {char.accessory === 'stud' && <circle cx="27.5" cy="51.5" r="1.7" fill="#e0f2fe" />}

        {/* 臉部輪廓（立體球面光影） */}
        <path
          d={
            char.gender === 'male'
              ? 'M29 36 C29 22, 71 22, 71 36 L70 50 C70 61, 59 68, 50 68 C41 68, 30 61, 30 50 Z'
              : 'M30 37 C30 22, 70 22, 70 37 C70 53, 61 66, 50 67 C39 66, 30 53, 30 37 Z'
          }
          fill={`url(#${skinGradId})`}
        />
        <ellipse cx="44" cy="40" rx="10" ry="6" fill="#ffffff" fillOpacity="0.14" />

        {/* 腮紅（女性角色柔美點綴） */}
        {char.gender === 'female' && (
          <>
            <ellipse cx="37" cy="52" rx="4.5" ry="2.2" fill="#fb7185" fillOpacity="0.28" />
            <ellipse cx="63" cy="52" rx="4.5" ry="2.2" fill="#fb7185" fillOpacity="0.28" />
          </>
        )}

        {/* 眉毛 */}
        <path
          d={
            char.gender === 'male'
              ? 'M35 39 Q41 37 46 39.5 M54 39.5 Q59 37 65 39'
              : 'M35 40 Q40 37.5 46 39.5 M54 39.5 Q60 37.5 65 40'
          }
          fill="none"
          stroke={char.hair}
          strokeWidth={char.gender === 'male' ? '2.5' : '1.7'}
          strokeLinecap="round"
        />

        {/* 眼睛 */}
        <g>
          {/* 左眼 */}
          <ellipse cx="40.5" cy="46" rx="4.1" ry={char.gender === 'male' ? '3.1' : '3.8'} fill="#ffffff" />
          <circle cx="41" cy="46" r={char.gender === 'male' ? '2.3' : '2.7'} fill={char.eyes} />
          <circle cx="42.1" cy="44.8" r="1.0" fill="#ffffff" />
          {char.gender === 'female' && (
            <path d="M35.5 44.5 Q40.5 41.2 45.2 44.2" fill="none" stroke="#18181b" strokeWidth="1.6" strokeLinecap="round" />
          )}

          {/* 右眼（支援眨眼） */}
          {char.wink ? (
            <path d="M55 46 Q59.5 42.5 64 46" fill="none" stroke="#18181b" strokeWidth="2.1" strokeLinecap="round" />
          ) : (
            <>
              <ellipse cx="59.5" cy="46" rx="4.1" ry={char.gender === 'male' ? '3.1' : '3.8'} fill="#ffffff" />
              <circle cx="59" cy="46" r={char.gender === 'male' ? '2.3' : '2.7'} fill={char.eyes} />
              <circle cx="60.1" cy="44.8" r="1.0" fill="#ffffff" />
              {char.gender === 'female' && (
                <path d="M54.8 44.2 Q59.5 41.2 64.5 44.5" fill="none" stroke="#18181b" strokeWidth="1.6" strokeLinecap="round" />
              )}
            </>
          )}
        </g>

        {/* 魅惑淚痣 */}
        {char.mole && <circle cx="62.5" cy="51.5" r="1" fill="#292524" />}

        {/* 鼻子 */}
        <path d="M50 49 L49 53.5 L51.5 53.8" fill="none" stroke="#c88a70" strokeWidth="1.2" strokeLinecap="round" />

        {/* 嘴唇與表情 */}
        {char.smirk ? (
          <path d="M44 58.5 Q51 61.2 57 57.5" fill="none" stroke={char.lip} strokeWidth="2.3" strokeLinecap="round" />
        ) : char.wink ? (
          <path d="M44 57.5 Q50 63 56 57.5 Z" fill={char.lip} />
        ) : (
          <path d="M44.5 58.5 Q50 61.5 55.5 58.5" fill="none" stroke={char.lip} strokeWidth="2.4" strokeLinecap="round" />
        )}

        {/* 眼鏡 / 愛心墨鏡 */}
        {char.accessory === 'glasses' && (
          <g stroke="#fbbf24" strokeWidth="1.6" fill="#38bdf8" fillOpacity="0.12">
            <rect x="33.5" y="42" width="13.5" height="8.5" rx="2.5" />
            <rect x="53" y="42" width="13.5" height="8.5" rx="2.5" />
            <line x1="47" y1="45.5" x2="53" y2="45.5" />
          </g>
        )}
        {char.accessory === 'heart_glasses' && (
          <g stroke="#fda4af" strokeWidth="1.4" fill="#f43f5e" fillOpacity="0.35">
            <ellipse cx="40.5" cy="46" rx="6.5" ry="5" />
            <ellipse cx="59.5" cy="46" rx="6.5" ry="5" />
            <line x1="47" y1="45.5" x2="53" y2="45.5" />
          </g>
        )}

        {/* 前層瀏海與髮絲立體高光 */}
        {char.gender === 'male' ? (
          <>
            <path
              d="M27 39 C26 18, 40 12, 52 12 C67 12, 74 20, 73 39 C68 29, 60 26, 52 33 C45 25, 34 28, 27 39 Z"
              fill={`url(#${hairGradId})`}
            />
            <path d="M36 18 Q50 13.5 64 19" fill="none" stroke={char.hairHighlight} strokeWidth="2.4" strokeOpacity="0.65" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path
              d="M26 42 C25 18, 38 11, 50 11 C62 11, 75 18, 74 42 C68 30, 58 25, 50 32 C42 25, 32 30, 26 42 Z"
              fill={`url(#${hairGradId})`}
            />
            <path d="M36 20 Q50 15 64 20" fill="none" stroke={char.hairHighlight} strokeWidth="2.4" strokeOpacity="0.65" strokeLinecap="round" />
          </>
        )}
      </svg>
      )}
    </div>
  );
}
