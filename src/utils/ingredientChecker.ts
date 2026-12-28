export type IngredientStatus = 'halal' | 'shubhah' | 'haram' | 'unrecognized';

export interface IngredientResult {
  name: string;
  status: IngredientStatus;
  explanation: string;
  translation?: string;
}

export function sanitizeJapaneseOcrText(text: string): string {
  return sliceIngredientSection(text)
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line
      .replace(/[A-Za-z0-9]/g, '')
      .replace(/[^\S ]+/g, ' ')
      .trim())
    .filter((line) => /[ぁ-んァ-ヶ一-龯々〆〇]/u.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sliceIngredientSection(text: string): string {
  const normalized = text.replace(/\r/g, '').trim();
  if (!normalized) return '';

  const headerMatch = normalized.match(/原材料名|原材料原料名|ingredients?/i);
  let section = headerMatch?.index !== undefined
    ? normalized.slice(headerMatch.index + headerMatch[0].length).replace(/^\s*[：:]/, '')
    : normalized;

  const footerPatterns = [
    '内容量',
    '賞味期限',
    '消費期限',
    '保存方法',
    '製造者',
    '販売者',
    '栄養成分',
  ];
  const footerIndex = footerPatterns.reduce((firstIndex, footer) => {
    const index = section.indexOf(footer);
    return index >= 0 && (firstIndex < 0 || index < firstIndex) ? index : firstIndex;
  }, -1);
  if (footerIndex >= 0) section = section.slice(0, footerIndex);

  return section
    .replace(/[（(]\s*(原材料|ingredients)[^）)]*[）)]/gi, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const japaneseTranslations: Record<string, string> = {
  '砂糖': 'sugar',
  'グルコース': 'glucose',
  'ブドウ糖': 'glucose',
  '果糖': 'fructose',
  '麦芽糖': 'maltose',
  '麦芽糖水飴': 'maltose syrup',
  '水飴': 'starch syrup',
  '植物油': 'plant oil',
  '植物油脂': 'plant-based fats and oils',
  'コーンスターチ': 'corn starch',
  'でん粉': 'starch',
  '澱粉': 'starch',
  '小麦粉': 'wheat flour',
  '大豆': 'soybeans',
  '醤油': 'soy sauce',
  'しょうゆ': 'soy sauce',
  '塩': 'salt',
  '水': 'water',
  '酢': 'vinegar',
  'みりん': 'mirin (alcohol seasoning)',
  '酒': 'alcohol',
  '日本酒': 'sake',
  'ゼラチン': 'gelatin',
  '乳': 'milk',
  '乳製品': 'dairy',
  'クリーム': 'cream',
  '卵': 'egg',
  '豚肉': 'pork',
  '豚脂': 'pork fat',
  'ラード': 'lard',
  '鶏肉': 'chicken',
  '牛肉': 'beef',
  '香料': 'flavorings',
  '着色料': 'colorings',
  '増粘剤': 'thickener',
  '乳化剤': 'emulsifier',
  '酸味料': 'acidulant',
  '保存料': 'preservative',
  '甘味料': 'sweetener',
  '主あめ': 'maltose syrup',
  'ショートニング': 'shortening',
  'マーガリン': 'margarine',
  '味噌': 'miso',
  '醸造酢': 'brewed vinegar',
  '発酵調味料': 'fermented seasoning',
  'アミノ酸': 'amino acid',
  '生クリーム': 'fresh cream',
  'チーズ': 'cheese',
  'ブイヨン': 'bouillon',
  '加工油脂': 'processed fats and oils',
  '混合油脂': 'mixed fats and oils',
};

export function translateJapaneseIngredient(name: string): string | undefined {
  const normalized = name.trim()
    .replace(/[（(].*[）)]/g, '')
    .replace(/原材料名?[:：]?/g, '')
    .replace(/詳細[^：:]*[:：]?/g, '')
    .trim();
  const exactMatch = japaneseTranslations[normalized];
  if (exactMatch) return exactMatch;

  const partialMatch = Object.entries(japaneseTranslations).find(([keyword]) =>
    normalized.includes(keyword));
  return partialMatch?.[1];
}

const haramPatterns = [
  /\b(pork|pig|swine|lard|bacon|ham)\b/i,
  /\b(alcohol|ethanol|wine|beer|rum|brandy|vodka|whisky|whiskey|gin|sake|mirin)\b/i,
  /(豚肉|豚脂|豚由来|豚エキス|ポーク|豚ゲンコツ|豚骨|豚コラーゲン|豚ゼラチン|ラード|ベーコン|ハム|アルコール|酒精|ワイン|ビール|ラム酒|ブランデー|ウォッカ|ウイスキー|ジン|日本酒|清酒|みりん)/,
];

const uncertainPatterns = [
  /\b(gelatin|gelatine|e441)\b/i,
  /\b(e471|mono\s*[- ]?and\s*[- ]?diglycerides|monoglycerides|diglycerides)\b/i,
  /\b(glycerin|glycerine|glycerol|enzymes?|rennet|whey|collagen|animal|meat|chicken|beef|lamb|mutton|tallow)\b/i,
  /\b(natural flavors?|natural flavours?|flavorings?|flavourings?)\b/i,
  /\b(carmine|cochineal|shellac)\b/i,
  /(ゼラチン|ゲルアチン|グリセリン|グリセロール|グリセリン脂肪酸エステル|酵素|レンネット|ホエイ|乳清|コラーゲン|動物性|肉|チキン|鶏肉|牛肉|ラム肉|牛脂|鶏脂|香料|カーマイン|コチニール|シェラック|乳化剤|ショートニング|マーガリン|醤油|しょうゆ|味噌|酢|醸造酢|発酵調味料|アミノ酸|生クリーム|チーズ|ブイヨン|加工油脂|混合油脂)/,
];

const plantPatterns = [
  /\b(plant[- ]based|vegetable|fruit|vegan|water|salt|sugar|glucose|fructose|corn|wheat|rice|oats?|soy|soya|beans?|peas?|potato|tomato|onion|garlic|cocoa|cacao|chocolate|herbs?|spices?|starch|pectin|cellulose|olive oil|sunflower oil|palm oil|canola oil|rapeseed oil|coconut oil|citric acid|baking soda|yeast)\b/i,
  /(植物性油脂|植物油|野菜|果物|フルーツ|ビーガン|水|塩|砂糖|糖|グルコース|ブドウ糖|果糖|とうもろこし|コーン|小麦|米|オート麦|大豆|豆|エンドウ|じゃがいも|ジャガイモ|トマト|玉ねぎ|ニンニク|カカオ|ココア|チョコレート|ハーブ|香辛料|澱粉|デンプン|ペクチン|セルロース|オリーブ油|ひまわり油|パーム油|菜種油|キャノーラ油|ココナッツ油|クエン酸|重曹|酵母)/,
];

const shubhahIngredientNotes: Array<{ keywords: string[]; note: string }> = [
  { keywords: ['乳化剤'], note: 'Emulsifiers can be plant- or animal-derived. Check the manufacturer or halal certification.' },
  { keywords: ['ショートニング'], note: 'Shortening may contain vegetable or animal fats. Check the manufacturer.' },
  { keywords: ['マーガリン'], note: 'Margarine may contain dairy or animal fats. Check whether it is plant-based.' },
  { keywords: ['醤油', 'しょうゆ'], note: 'Some soy sauces contain trace or added alcohol.' },
  { keywords: ['味噌'], note: 'Miso fermentation or flavorings can involve alcohol.' },
  { keywords: ['醸造酢', '酢'], note: 'Vinegar can have alcohol or sake-derived ingredients depending on production.' },
  { keywords: ['発酵調味料'], note: 'Fermented seasonings can include mirin or sake-derived ingredients.' },
  { keywords: ['アミノ酸'], note: 'The source of amino acids is not always specified on short labels.' },
  { keywords: ['生クリーム', 'クリーム'], note: 'Dairy is often permissible, but check rennet, stabilizers, and cross-contamination.' },
  { keywords: ['チーズ'], note: 'Check the rennet source and stabilizers used in this cheese.' },
  { keywords: ['ブイヨン'], note: 'Bouillon can contain meat extracts or animal fats.' },
  { keywords: ['加工油脂', '混合油脂'], note: 'Processed or mixed fats can blend vegetable oils with meat extracts or animal fats.' },
  { keywords: ['ゼラチン', 'ゲルアチン'], note: 'Gelatin source is often unclear or animal-derived; verify whether it is plant-based or halal-certified.' },
  { keywords: ['グリセリン', 'グリセロール'], note: 'Glycerin or glycerol can come from plant or animal sources.' },
];

export function isRecognizedIngredientKeyword(name: string): boolean {
  return haramPatterns.some((pattern) => pattern.test(name))
    || uncertainPatterns.some((pattern) => pattern.test(name))
    || plantPatterns.some((pattern) => pattern.test(name));
}

export function classifyIngredient(name: string): IngredientResult {
  if (haramPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'haram',
      explanation: 'This term matches an ingredient commonly considered impermissible, such as pork-derived ingredients or alcohol.',
    };
  }

  if (uncertainPatterns.some((pattern) => pattern.test(name))) {
    const matchedNote = shubhahIngredientNotes.find(({ keywords }) =>
      keywords.some((keyword) => name.includes(keyword) || name.toLowerCase().includes(keyword.toLowerCase())));
    return {
      name,
      status: 'shubhah',
      explanation: matchedNote?.note
        ?? 'Its source or preparation can vary. Check the manufacturer or look for reliable halal certification.',
    };
  }

  if (plantPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'halal',
      explanation: 'This appears to be a plant-based or commonly permissible ingredient; processing and other ingredients still matter.',
    };
  }

  return {
    name,
    status: 'unrecognized',
    explanation: 'Could not identify this text as a known ingredient. Review the original label or OCR text.',
  };
}

export function splitIngredientList(text: string): string[] {
  const section = sliceIngredientSection(text);
  if (!section) return [];

  const particles = new Set(['と', 'の', 'に', 'を', 'は', 'が', 'で', 'も']);
  const noisePatterns = [
    /^紙$/,
    /^プラ$/,
    /直射日光/,
    /高温多湿/,
    /開封後/,
    /^内容量/,
    /^賞味期限/,
    /^消費期限/,
    /^保存方法/,
    /^製造者/,
    /^販売者/,
    /^栄養成分/,
  ];

  const splitOutsideParentheses = (value: string): string[] => {
    const items: string[] = [];
    let current = '';
    let depth = 0;
    for (const character of value) {
      if (character === '（' || character === '(') depth += 1;
      if (character === '）' || character === ')') depth = Math.max(0, depth - 1);
      if ((character === '、' || character === '・' || character === '／' || character === '/' || character === ',' || character === '，' || character === '|' || character === '\n' || character === '。') && depth === 0) {
        if (current.trim()) items.push(current.trim());
        current = '';
      } else {
        current += character;
      }
    }
    if (current.trim()) items.push(current.trim());
    return items;
  };

  return splitOutsideParentheses(section)
    .flatMap((item) => item
      .replace(/^\s*(原材料名?|原材料の一部|原材料として使用|contains?|ingredients?)\s*[:：]\s*/i, '')
      .replace(/[【】[\]{}]/g, ' ')
      .split(/\s{2,}/))
    .map((item) => item.trim())
    .filter((item) =>
      item.length > 0
      && !particles.has(item)
      && item.length <= 160
      && !noisePatterns.some((pattern) => pattern.test(item))
      && !/^(詳細.*(成分|口計|表示)|原材料名?|アレルギー)/.test(item));
}
