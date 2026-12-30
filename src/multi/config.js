// 多人模式的所有數字。【定】＝使用者決定；其他是 Claude 建議的，可以直接改。
/** 連線版本：訊息格式或規則改了就加一，不同版本不能同房 */
/** 遊戲版本：首頁的 __mpver 是 game.js 的內容雜湊，程式不同的玩家不能同房；單獨跑測試時沒有首頁，用 '1' */
export const VERSION = String(globalThis.__mpver || '1').slice(0, 20);

/** 九位老師，順序和 src/game.js 的 BOSS 一樣（公民＝0…國文＝8）。hp、pm 是單人的血量和破防門檻，接進遊戲時用 setTeachers() 換成遊戲裡的數字，才不會兩邊不同 */
export const TEACHERS = [
  { id: 'civ', n: '公民', hp: 1020, pm: 150 }, { id: 'eng', n: '英文', hp: 1100, pm: 153 }, { id: 'ear', n: '地科', hp: 1190, pm: 158 },
  { id: 'che', n: '化學', hp: 1290, pm: 188 }, { id: 'his', n: '歷史', hp: 1400, pm: 210 }, { id: 'geo', n: '地理', hp: 1500, pm: 233 },
  { id: 'mat', n: '數學', hp: 1560, pm: 255 }, { id: 'phy', n: '物理', hp: 1660, pm: 278 }, { id: 'chi', n: '國文', hp: 1780, pm: 300 },
];
export const setTeachers = l => { for (const b of l) { const t = TEACHERS.find(t => t.id === b.id); if (t) Object.assign(t, { hp: b.hp, pm: b.pm }); } };
/** 【定】理組、文組各有哪幾位；組內順序照單人模式由易到難 */
export const GROUPS = {
  sci: { n: '理組', of: [1, 2, 3, 6, 7] },   // 英文、地科、化學、數學、物理
  art: { n: '文組', of: [0, 4, 5, 8] },      // 公民、歷史、地理、國文
};
/** 六位學生，順序和 ROLES 一樣。dps 用來估傷害上限和 NPC 的攻擊力 */
export const STUDENTS = [
  { n: '吳郭宇', w: '單手劍', hp: 180, dps: 50, c: '#7d8c94' }, { n: '白代瑜', w: '雙刀', hp: 150, dps: 55, c: '#6d90b4' }, { n: '齊予', w: '重劍', hp: 150, dps: 60, c: '#1d3f94' },
  { n: '霏迂', w: '小刀', hp: 150, dps: 55, c: '#2f6fae' }, { n: '操雲', w: '雙手重劍', hp: 1, dps: 150, c: '#5f7d3a', need: 3 }, { n: '匹木予', w: '盾劍', hp: 180, dps: 25, c: '#a07a4a', need: 3 },
];

export const GAME = {
  maxPlayers: 8,     // 【定】含 NPC
  minPlayers: 1,
  intro: 3000,       // 每關開場
  clear: 4500,       // 打倒老師到下一關
  hpPer: .65,        // 每多一個真人，老師血量加幾倍
  hpNpc: .35,        // 每多一個 NPC
  postPer: .35, postNpc: .15,   // 破防門檻
  rescue: 3000,      // 靠近隊友多久救起來
  near: 1.7,         // 多近算靠近（公尺）
  rescueHp: .4,      // 救起來剩多少血
  fade: 1.5,         // 走開後進度退多快（倍）
  outGrace: 700,     // 倒下前一刻送出的攻擊，晚到多久還算
  bound: 640,        // 座標上限（地科的宇宙在 z=-500）
};
/** 房主驗證別人回報的傷害。超過就砍到上限，不會踢人 */
export const HIT = { per: 400, rate: 3, burst: 900, post: 90, postRate: 90, postBurst: 260, reach: 16 };
export const NPC = { dps: .55, dodge: .72, speed: 3.4, ring: 1.9, rest: 1 };
export const AUTO = { human: '玩家', npc: '電腦' };

/** 老師的狀態名稱，和 game.js 的 B.st 相同；快照只傳號碼 */
export const ACTS = ['none', 'intro', 'perch', 'aim', 'move', 'hop', 'ready', 'press', 'rush', 'wind', 'rec', 'stagger', 'burst', 'runback', 'grab', 'phase', 'gap', 'cast', 'dead'];
/** 學生的動作。第二階段把 game.js 的動作對應過來 */
export const ANIMS = ['idle', 'run', 'guard', 'dash', 'light', 'heavy', 'fin', 'charge', 'hurt', 'fly', 'down', 'help', 'win'];
export const FLAG = { guard: 1, dash: 2, perfect: 4, burn: 8, acid: 16, poison: 32 };

export const NET = {
  proto: 1, prefix: 'thortsui-moyu-',
  snap: 66, input: 50, ping: 1000, tick: 100,   // 快照、自己的位置、心跳、內部檢查的間隔（毫秒）
  quiet: 4000, grace: 10000,                    // 多久沒消息算離開、斷線保留多久
  hold: 10000, choose: 5000, giveUp: 60000,     // 換房主：總共 10 秒，第 5 秒公布人選
  hidden: 2500,                                 // 房主切到背景多久就交棒
  try: 11000, tryLong: 60000, dial: 9000, redial: 3500, candDial: 3500, hello: 6000, pending: 16,
  guest: { msg: 1024, cast: 32, rate: 25, burst: 60, castRate: 35, castBurst: 70, strikes: 20, flood: 200 },   // 訪客資料上限
};
/** 自由配對 */
export const MATCH = {
  prefix: NET.prefix + 'm', slots: 8,
  need: 4, few: 2, patience: 20000,   // 滿 4 人就開始；至少 2 人而且 20 秒沒有新的人來也開始
  count: 5000, slow: 30000, again: 30000, hold: 4000, choose: 2000, lost: 4000, dial: 5000, claim: 6000, stale: 20000, tend: [5000, 20000], verify: 45000,
};
