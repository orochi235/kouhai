/** The seals the sidebar can wear, each two kanji stacked; `npm run seals` draws them. The first is the default. */
export const SEALS = [
  { id: 'kouhai', text: '控配', meaning: 'kōhai, in ateji: wait in attendance, deliver' },
  { id: 'choubo', text: '帳簿', meaning: 'account book' },
  { id: 'daichou', text: '台帳', meaning: 'ledger, register' },
  { id: 'bibou', text: '備忘', meaning: 'memorandum' },
  { id: 'kiroku', text: '記録', meaning: 'record' },
  { id: 'yakusoku', text: '約束', meaning: 'promise' },
  { id: 'saimu', text: '債務', meaning: 'debt, obligation' },
  { id: 'giri', text: '義理', meaning: 'duty owed' },
  { id: 'houon', text: '報恩', meaning: 'repaying a kindness' },
  { id: 'shukudai', text: '宿題', meaning: 'homework, an open question' },
  { id: 'shitsumon', text: '質問', meaning: 'question' },
  { id: 'kaitou', text: '回答', meaning: 'answer' },
  { id: 'henji', text: '返事', meaning: 'reply' },
  { id: 'dengon', text: '伝言', meaning: 'message left for you' },
  { id: 'shouchi', text: '承知', meaning: 'understood, at once' },
  { id: 'goyou', text: '御用', meaning: 'at your service' },
  { id: 'miketsu', text: '未決', meaning: 'pending, unsettled' },
  { id: 'seisan', text: '精算', meaning: 'settling up' },
  { id: 'kanjou', text: '勘定', meaning: 'the bill, the accounts' },
  { id: 'bantou', text: '番頭', meaning: 'head clerk' },
] as const;

export type SealId = (typeof SEALS)[number]['id'];
