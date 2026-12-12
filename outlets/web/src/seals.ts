/**
 * The sidebar seal: two kanji stacked, spelling kōhai in ateji. The top one is read kō, the bottom
 * one hai, so any pairing still says the name. `npm run seals` draws each kanji.
 */
export const KOU = [
  { char: '控', gloss: 'wait in attendance, hold back' },
  { char: '光', gloss: 'light' },
  { char: '高', gloss: 'high' },
  { char: '交', gloss: 'mix, exchange' },
  { char: '荒', gloss: 'wild, rough' },
  { char: '興', gloss: 'rise, revive' },
  { char: '向', gloss: 'face toward' },
  { char: '皇', gloss: 'emperor' },
  { char: '降', gloss: 'descend' },
  { char: '好', gloss: 'fond of, good' },
  { char: '考', gloss: 'think' },
  { char: '公', gloss: 'public, lord' },
  { char: '幸', gloss: 'good fortune' },
  { char: '功', gloss: 'merit' },
  { char: '孝', gloss: 'filial devotion' },
  { char: '航', gloss: 'voyage' },
  { char: '香', gloss: 'fragrance' },
  { char: '康', gloss: 'ease, health' },
  { char: '巧', gloss: 'skillful' },
  { char: '講', gloss: 'lecture' },
  { char: '耕', gloss: 'till' },
  { char: '鋼', gloss: 'steel' },
  { char: '港', gloss: 'harbor' },
  { char: '甲', gloss: 'armor, first' },
] as const;

export const HAI = [
  { char: '配', gloss: 'distribute, deliver' },
  { char: '背', gloss: 'back, stature' },
  { char: '輩', gloss: 'fellows, comrades' },
  { char: '廃', gloss: 'abolish, ruin' },
  { char: '杯', gloss: 'cup' },
  { char: '灰', gloss: 'ash' },
  { char: '拝', gloss: 'worship, bow' },
  { char: '俳', gloss: 'actor, haiku' },
  { char: '排', gloss: 'push aside' },
  { char: '敗', gloss: 'defeat' },
  { char: '肺', gloss: 'lung' },
  { char: '牌', gloss: 'tablet, tile' },
  { char: '盃', gloss: 'sake cup' },
  { char: '佩', gloss: 'wear at the belt' },
  { char: '胚', gloss: 'embryo' },
  { char: '吠', gloss: 'bark' },
] as const;

export type Kou = (typeof KOU)[number]['char'];
export type Hai = (typeof HAI)[number]['char'];

/** Pairings worth a name: real words read kōhai, and ateji that make a pun. The first is the default. */
export const PRESETS: readonly { kou: Kou; hai: Hai; meaning: string }[] = [
  { kou: '控', hai: '配', meaning: 'ateji: wait in attendance, deliver' },
  { kou: '光', hai: '背', meaning: 'halo behind a Buddha' },
  { kou: '高', hai: '配', meaning: 'your kind consideration' },
  { kou: '交', hai: '配', meaning: 'crossbreeding' },
  { kou: '荒', hai: '廃', meaning: 'ruin, desolation' },
  { kou: '興', hai: '廃', meaning: 'rise and fall' },
  { kou: '向', hai: '背', meaning: 'allegiance, for or against' },
  { kou: '皇', hai: '杯', meaning: 'the Emperor’s Cup' },
  { kou: '降', hai: '灰', meaning: 'ashfall' },
  { kou: '光', hai: '輩', meaning: 'ateji: shining comrades' },
  { kou: '考', hai: '拝', meaning: 'ateji: ponder, then bow' },
  { kou: '幸', hai: '配', meaning: 'ateji: deliver good fortune' },
  { kou: '功', hai: '輩', meaning: 'ateji: comrades of merit' },
  { kou: '香', hai: '杯', meaning: 'ateji: fragrant cup' },
  { kou: '航', hai: '配', meaning: 'ateji: delivered by sea' },
  { kou: '巧', hai: '俳', meaning: 'ateji: a skillful actor' },
];

/** A kanji's name in file names and CSS classes: its code point, as `u63a7`. */
export const slugOf = (char: string) => `u${(char.codePointAt(0) ?? 0).toString(16)}`;
