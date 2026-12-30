export type AvatarCategory = 'hot' | 'cool' | 'glam' | 'guy';

export interface CharacterAvatar {
  id: string;
  name: string;
  title: string;
  category: AvatarCategory;
  categoryLabel: string;
  bgGradient: [string, string];
  skin: string;
  hair: string;
  hairHighlight: string;
  eyes: string;
  lip: string;
  outfit: string;
  outfitAccent: string;
  gender: 'female' | 'male';
  hairStyle: 'wavy' | 'ponytail' | 'straight' | 'bob' | 'updo' | 'parted' | 'spiky' | 'wolf';
  accessory?: 'heart_glasses' | 'gold_hoops' | 'pearl_drops' | 'glasses' | 'hairpin' | 'necklace' | 'choker' | 'stud' | 'tie';
  curvy?: boolean;
  wink?: boolean;
  smirk?: boolean;
  mole?: boolean;
}

export const AVATAR_CATEGORIES: Array<{ id: 'all' | AvatarCategory; label: string }> = [
  { id: 'all', label: '全部 12 位' },
  { id: 'hot', label: '辣妹' },
  { id: 'cool', label: '高冷美女' },
  { id: 'glam', label: '性感爆乳' },
  { id: 'guy', label: '帥哥' },
];

export const CHARACTER_AVATARS: CharacterAvatar[] = [
  // ===== 辣妹系（3 位） =====
  {
    id: 'hot_1',
    name: '蜜桃',
    title: '火辣甜心',
    category: 'hot',
    categoryLabel: '辣妹',
    bgGradient: ['#fb7185', '#9f1239'],
    skin: '#fde0cc',
    hair: '#b45309',
    hairHighlight: '#fbbf24',
    eyes: '#7c2d12',
    lip: '#f43f5e',
    outfit: '#e11d48',
    outfitAccent: '#fda4af',
    gender: 'female',
    hairStyle: 'wavy',
    accessory: 'heart_glasses',
    wink: true,
  },
  {
    id: 'hot_2',
    name: '薇薇',
    title: '夜店女王',
    category: 'hot',
    categoryLabel: '辣妹',
    bgGradient: ['#9333ea', '#3b0764'],
    skin: '#f9d5be',
    hair: '#4c0519',
    hairHighlight: '#e11d48',
    eyes: '#581c87',
    lip: '#be123c',
    outfit: '#18181b',
    outfitAccent: '#f59e0b',
    gender: 'female',
    hairStyle: 'wavy',
    accessory: 'gold_hoops',
    smirk: true,
  },
  {
    id: 'hot_3',
    name: '夏娜',
    title: '陽光辣妹',
    category: 'hot',
    categoryLabel: '辣妹',
    bgGradient: ['#f97316', '#9a3412'],
    skin: '#e8b48e',
    hair: '#78350f',
    hairHighlight: '#fde047',
    eyes: '#451a03',
    lip: '#fb7185',
    outfit: '#ec4899',
    outfitAccent: '#fef08a',
    gender: 'female',
    hairStyle: 'ponytail',
    accessory: 'choker',
    wink: true,
  },

  // ===== 高冷美女系（3 位） =====
  {
    id: 'cool_1',
    name: '冰璃',
    title: '冰山御姐',
    category: 'cool',
    categoryLabel: '高冷美女',
    bgGradient: ['#38bdf8', '#1e3a8a'],
    skin: '#fff1e6',
    hair: '#cbd5e1',
    hairHighlight: '#f8fafc',
    eyes: '#6366f1',
    lip: '#e11d48',
    outfit: '#0f172a',
    outfitAccent: '#7dd3fc',
    gender: 'female',
    hairStyle: 'straight',
    accessory: 'necklace',
  },
  {
    id: 'cool_2',
    name: '雪奈',
    title: '黑長直女神',
    category: 'cool',
    categoryLabel: '高冷美女',
    bgGradient: ['#0f766e', '#042f2e'],
    skin: '#ffefe6',
    hair: '#171717',
    hairHighlight: '#52525b',
    eyes: '#1e293b',
    lip: '#dc2626',
    outfit: '#064e3b',
    outfitAccent: '#fde68a',
    gender: 'female',
    hairStyle: 'straight',
    accessory: 'pearl_drops',
  },
  {
    id: 'cool_3',
    name: '瑾瑜',
    title: '冷豔女總裁',
    category: 'cool',
    categoryLabel: '高冷美女',
    bgGradient: ['#475569', '#0f172a'],
    skin: '#fce4d6',
    hair: '#3f2314',
    hairHighlight: '#92400e',
    eyes: '#334155',
    lip: '#be185d',
    outfit: '#1e3a8a',
    outfitAccent: '#f8fafc',
    gender: 'female',
    hairStyle: 'bob',
    accessory: 'glasses',
  },

  // ===== 性感豐滿爆乳御姐系（3 位） =====
  {
    id: 'glam_1',
    name: '菲菲',
    title: '性感尤物',
    category: 'glam',
    categoryLabel: '性感爆乳',
    bgGradient: ['#db2777', '#500724'],
    skin: '#fde2cf',
    hair: '#d97706',
    hairHighlight: '#fef08a',
    eyes: '#7e22ce',
    lip: '#e11d48',
    outfit: '#881337',
    outfitAccent: '#fbbf24',
    gender: 'female',
    hairStyle: 'wavy',
    accessory: 'necklace',
    curvy: true,
    mole: true,
    smirk: true,
  },
  {
    id: 'glam_2',
    name: '牡丹',
    title: '旗袍女神',
    category: 'glam',
    categoryLabel: '性感爆乳',
    bgGradient: ['#b91c1c', '#450a0a'],
    skin: '#ffe8d8',
    hair: '#1c1917',
    hairHighlight: '#78716c',
    eyes: '#292524',
    lip: '#dc2626',
    outfit: '#991b1b',
    outfitAccent: '#facc15',
    gender: 'female',
    hairStyle: 'updo',
    accessory: 'hairpin',
    curvy: true,
    mole: true,
  },
  {
    id: 'glam_3',
    name: '蕾拉',
    title: '歐美甜辣',
    category: 'glam',
    categoryLabel: '性感爆乳',
    bgGradient: ['#d97706', '#451a03'],
    skin: '#eab892',
    hair: '#5c2d16',
    hairHighlight: '#f59e0b',
    eyes: '#15803d',
    lip: '#be123c',
    outfit: '#78350f',
    outfitAccent: '#fde047',
    gender: 'female',
    hairStyle: 'wavy',
    accessory: 'gold_hoops',
    curvy: true,
    wink: true,
  },

  // ===== 帥哥系（3 位） =====
  {
    id: 'guy_1',
    name: '宸軒',
    title: '冷酷霸總',
    category: 'guy',
    categoryLabel: '帥哥',
    bgGradient: ['#334155', '#020617'],
    skin: '#f5d5be',
    hair: '#111827',
    hairHighlight: '#475569',
    eyes: '#0f172a',
    lip: '#b47a68',
    outfit: '#1e293b',
    outfitAccent: '#be123c',
    gender: 'male',
    hairStyle: 'parted',
    accessory: 'tie',
    smirk: true,
  },
  {
    id: 'guy_2',
    name: '子豪',
    title: '陽光型男',
    category: 'guy',
    categoryLabel: '帥哥',
    bgGradient: ['#0284c7', '#0c4a6e'],
    skin: '#f3cfa9',
    hair: '#6b3e26',
    hairHighlight: '#d97706',
    eyes: '#3b2416',
    lip: '#c07f6a',
    outfit: '#0369a1',
    outfitAccent: '#e0f2fe',
    gender: 'male',
    hairStyle: 'spiky',
    accessory: 'stud',
  },
  {
    id: 'guy_3',
    name: '阿凱',
    title: '壞痞帥哥',
    category: 'guy',
    categoryLabel: '帥哥',
    bgGradient: ['#4f46e5', '#1e1b4b'],
    skin: '#f4d3ba',
    hair: '#94a3b8',
    hairHighlight: '#f1f5f9',
    eyes: '#312e81',
    lip: '#b87664',
    outfit: '#18181b',
    outfitAccent: '#e2e8f0',
    gender: 'male',
    hairStyle: 'wolf',
    accessory: 'necklace',
    smirk: true,
  },
];

export const DEFAULT_AVATAR_ID = CHARACTER_AVATARS[0].id;

export function getCharacterAvatar(avatarId?: string | null): CharacterAvatar {
  if (!avatarId) return CHARACTER_AVATARS[0];
  return CHARACTER_AVATARS.find((a) => a.id === avatarId) ?? CHARACTER_AVATARS[0];
}
