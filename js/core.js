// Hot Seat: core state, helpers, ratings, contracts. Runs in the browser and in node.
var EVENTS = typeof EVENTS === 'undefined' ? [] : EVENTS;
var S = null;                       // the whole save
const G = {};                       // engine namespace
const START = 2026, SEASONS = 20;

// ---------- random (seeded, stored in the save so reloads repeat) ----------
G.r = () => { let t = (S.rng = (S.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
G.ri = (a, b) => a + Math.floor(G.r() * (b - a + 1));
G.pick = a => a[Math.floor(G.r() * a.length)];
G.nrm = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - G.r())) * Math.cos(6.283185 * G.r());
G.wpick = (a, f) => { let t = 0; const w = a.map(x => { const v = Math.max(0, f(x)); t += v; return v; }); let u = G.r() * t; for (let i = 0; i < a.length; i++) { u -= w[i]; if (u <= 0) return a[i]; } return a[a.length - 1]; };
G.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(G.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0);
const avg = (a, f = x => x) => a.length ? sum(a, f) / a.length : 0;
const R1 = v => Math.round(v * 10) / 10;

// ---------- positions ----------
const POS = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'S', 'K', 'P'];
const OFFP = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'], DEFP = ['EDGE', 'DT', 'LB', 'CB', 'S'];
const STARTERS = { QB: 1, RB: 1, WR: 3, TE: 1, OT: 2, OG: 2, C: 1, EDGE: 2, DT: 2, LB: 2, CB: 3, S: 2, K: 1, P: 1 };
const IDEAL = { QB: 3, RB: 4, WR: 6, TE: 3, OT: 4, OG: 4, C: 2, EDGE: 5, DT: 5, LB: 6, CB: 5, S: 4, K: 1, P: 1 };
const MINP = { QB: 2, RB: 3, WR: 5, TE: 2, OT: 3, OG: 3, C: 1, EDGE: 4, DT: 4, LB: 4, CB: 4, S: 3, K: 1, P: 1 };
const SK = {
  QB: ['Arm', 'Accuracy', 'Deep ball', 'Decisions', 'Pocket', 'Mobility'], RB: ['Speed', 'Power', 'Vision', 'Elusiveness', 'Hands', 'Pass pro'],
  WR: ['Speed', 'Routes', 'Hands', 'Release', 'Contested', 'After catch'], TE: ['Speed', 'Routes', 'Hands', 'Contested', 'Run block', 'Pass block'],
  OL: ['Pass block', 'Run block', 'Strength', 'Footwork', 'Awareness', 'Discipline'], DL: ['Pass rush', 'Run stop', 'Strength', 'Burst', 'Moves', 'Motor'],
  LB: ['Tackling', 'Coverage', 'Run fits', 'Blitz', 'Speed', 'Awareness'], CB: ['Man', 'Zone', 'Speed', 'Ball skills', 'Press', 'Tackling'],
  S: ['Zone', 'Man', 'Range', 'Ball skills', 'Tackling', 'Run support'], K: ['Power', 'Accuracy', 'Consistency', 'Clutch'], P: ['Power', 'Accuracy', 'Consistency', 'Clutch']
};
G.skn = pos => SK[pos] || (pos === 'EDGE' || pos === 'DT' ? SK.DL : SK.OL);
const PHYS = { QB: [0, 5], RB: [0, 3], WR: [0, 5], TE: [0], OT: [3], OG: [3], C: [3], EDGE: [3], DT: [3], LB: [4], CB: [2], S: [2], K: [0], P: [0] };
// share of the cap a 97-rated player commands, and how steep the curve is
// (fitted to real veteran deals signed in 2025 and 2026)
const MKT = { QB: [20.5, 1.2], RB: [6.8, 1.4], WR: [14.2, 1.3], TE: [6.8, 1.1], OT: [11.4, 1.25], OG: [9.8, 1.45], C: [8.4, 1.45], EDGE: [15, 1.45], DT: [11.6, 1.3], LB: [7.6, 1.35], CB: [11.2, 1.4], S: [8.8, 1.45], K: [2.3, 1], P: [1.5, 1] };
const PEAK = { QB: 34, RB: 26, WR: 29, TE: 30, OT: 31, OG: 31, C: 32, EDGE: 29, DT: 30, LB: 29, CB: 28, S: 30, K: 39, P: 39 };
const TRAITS = ['Leader', 'Quiet pro', 'Competitor', 'Wants the ball', 'Money first', 'Loyal', 'Film junkie', 'Raw', 'Streaky', 'Ironman', 'Ring chaser', 'Mentor'];

// ---------- lookups ----------
G.team = t => S.T[t];
G.age = p => { const [y, m] = p.b.split('-').map(Number); return S.year - y - (m > 9 ? 1 : 0); };
G.ros = t => S.R[t].map(i => S.P[i]);                         // active roster (53)
G.pss = t => (S.PS[t] || []).map(i => S.P[i]);
// Injured reserve: he stays in S.R (so his full salary counts and his contract carries on) but p.ir takes him off the 53 and the depth chart.
// p.ir = { n: team games missed, ret: may come back this season, used: his return was already charged }
G.act = t => G.ros(t).filter(p => !p.ir);
G.irs = t => G.ros(t).filter(p => p.ir);
G.nAct = t => G.act(t).length;
const IR_MIN = 4, IR_RET = 8, IR_CUT = 2;                      // games out, returns a season (two more in the playoffs), return tags while cutting to 53
G.irMax = () => IR_RET + (S.phase === 'playoffs' ? 2 : 0);
G.irLeft = t => Math.max(0, G.irMax() - (S.T[t].irU || 0));
G.irOpen = () => ['pre', 'week', 'playoffs'].includes(S.phase);
G.irTag = t => !(S.phase === 'pre' && G.nAct(t) > 53) ? 1 : (S.T[t].irP || 0) < IR_CUT ? 2 : 0;   // 1 can return, 2 can return but the tag is spent now, 0 out for the season
G.toIR = p => { const T = S.T[p.t], k = G.irTag(p.t); p.ir = { n: 0, ret: k ? 1 : 0, used: k === 2 ? 1 : 0 }; if (k === 2) { T.irP = (T.irP || 0) + 1; T.irU = (T.irU || 0) + 1; } G.auto(p.t, true); };
// which players used up returns: tagged on cut-down day (spent right then), or already activated
G.irWho = t => {
  const n = S.T[t].irU || 0; if (!n) return ''; const l = (x, w) => x.length > 1 ? `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]} ${w[1]}` : `${x[0]} ${w[0]}`, tag = G.irs(t).filter(p => p.ir.used).map(p => p.n), back = (S.T[t].irB || []).filter(e => e[1] === S.year).map(e => e[0]), more = Math.max(0, n - tag.length - back.length), o = [];
  if (tag.length) o.push(`${l(tag, ['went on while you were cutting to 53, which uses his return right away', 'went on while you were cutting to 53, which uses their returns right away'])}.`); if (back.length) o.push(`${l(back, ['has already come back', 'have already come back'])}.`); if (more) o.push(`${more} other${more > 1 ? 's were' : ' was'} used earlier this season.`); return o.join(' ');
};
G.irNo = p => !p.ir.ret ? 'Out for the season.' : p.irb && p.irb[0] === S.year && p.irb[1] > 1 ? 'He has come back twice already, the most allowed.' : p.ir.n < IR_MIN ? `${IR_MIN - p.ir.n} more game${IR_MIN - p.ir.n > 1 ? 's' : ''} before he can return.` : p.inj ? `Still hurt, about ${p.inj} week${p.inj > 1 ? 's' : ''}.` : !p.ir.used && !G.irLeft(p.t) ? 'You have used all your returns.' : '';   // '' means he can come back
G.offIR = p => { const T = S.T[p.t]; (T.irB = (T.irB || []).filter(e => e[1] === S.year)).push([p.n, S.year]); p.irb = [S.year, p.irb && p.irb[0] === S.year ? p.irb[1] + 1 : 1]; if (!p.ir.used) T.irU = (T.irU || 0) + 1; p.ir = 0; G.auto(p.t, true); };
// when a hurt player plays again. Each week played heals one week, and 26 more come off by training camp.
// { w } a week this season, { pr } a playoff round, { nx } a week of the coming season, 0 when he is ready for camp
const HEAL = 26;
// Injuries by name: [name, fewest and most weeks missed, how common, body part]. Body parts by position and by time missed are from NFL injury reports, 2022 to 2025;
// the week ranges for each diagnosis are the usual recovery times, with 0 a knock that costs the rest of one game.
const INJ = [
  ['cramps', 0, 0, 40, 'calf'], ['stinger', 0, 0, 35, 'neck'], ['bruised knee', 0, 1, 60, 'knee'], ['rolled ankle', 0, 0, 90, 'ankle'], ['bruised thigh', 0, 1, 25, 'quad'], ['bruised shoulder', 0, 1, 34, 'shoulder'], ['bruised ribs', 0, 2, 13, 'ribs'], ['tight hamstring', 0, 0, 55, 'hamstring'], ['dislocated finger', 0, 1, 14, 'hand'], ['back spasms', 0, 1, 14, 'back'],
  ['concussion', 1, 1, 180, 'head'], ['concussion', 2, 2, 80, 'head'], ['concussion', 3, 5, 28, 'head'],
  ['low ankle sprain', 1, 2, 103, 'ankle'], ['mild hamstring strain', 1, 1, 93, 'hamstring'], ['hamstring strain', 2, 5, 100, 'hamstring'], ['sprained knee', 1, 2, 80, 'knee'], ['sprained shoulder', 1, 3, 32, 'shoulder'], ['mild calf strain', 1, 1, 34, 'calf'], ['calf strain', 2, 6, 25, 'calf'], ['groin strain', 1, 4, 24, 'groin'], ['hip pointer', 1, 2, 22, 'hip'], ['hip flexor strain', 2, 5, 18, 'hip'], ['quad strain', 1, 5, 18, 'quad'],
  ['sprained foot', 1, 4, 20, 'foot'], ['turf toe', 1, 6, 9, 'toe'], ['strained back', 1, 4, 11, 'back'], ['strained neck', 1, 4, 14, 'neck'], ['cracked ribs', 2, 4, 9, 'ribs'], ['oblique strain', 1, 4, 9, 'core'], ['broken finger', 1, 3, 10, 'hand'], ['broken thumb', 3, 6, 8, 'hand'], ['broken hand', 3, 6, 9, 'hand'], ['hyperextended elbow', 1, 3, 9, 'elbow'], ['pectoral strain', 1, 5, 14, 'chest'],
  ['high ankle sprain', 3, 7, 95, 'ankle'], ['sprained MCL', 2, 6, 80, 'knee'], ['bone bruise in his knee', 2, 5, 28, 'knee'], ['torn meniscus', 4, 12, 45, 'knee'], ['sprained PCL', 4, 8, 12, 'knee'], ['separated shoulder', 2, 5, 16, 'shoulder'], ['dislocated shoulder', 4, 9, 12, 'shoulder'], ['fractured collarbone', 6, 11, 14, 'shoulder'], ['plantar fasciitis', 2, 6, 8, 'foot'],
  ['torn hamstring', 7, 17, 22, 'hamstring'], ['torn calf muscle', 7, 11, 12, 'calf'], ['sports hernia', 5, 10, 10, 'core'], ['dislocated elbow', 5, 9, 5, 'elbow'], ['broken wrist', 6, 11, 8, 'arm'], ['broken forearm', 6, 14, 8, 'arm'], ['stress fracture in his foot', 6, 13, 14, 'foot'], ['broken foot', 8, 17, 14, 'foot'], ['fractured fibula', 6, 14, 14, 'leg'], ['ankle fracture', 9, 20, 18, 'ankle'], ['herniated disc', 8, 24, 9, 'back'], ['neck injury', 9, 24, 7, 'neck'],
  ['torn pectoral muscle', 13, 27, 16, 'chest'], ['torn biceps', 13, 26, 9, 'arm'], ['torn triceps', 14, 27, 9, 'arm'], ['Lisfranc injury', 13, 30, 14, 'foot'], ['torn labrum', 15, 28, 16, 'shoulder'], ['torn ACL', 18, 36, 105, 'knee'], ['torn Achilles', 20, 37, 38, 'Achilles'], ['broken leg', 18, 34, 18, 'leg'], ['dislocated ankle', 18, 32, 10, 'ankle'], ['torn patellar tendon', 26, 37, 9, 'knee'], ['torn ACL and MCL', 27, 37, 16, 'knee']
];
// how much more or less often each position hurts a body part than the average player
const INJP = {
  QB: { head: 1.5, hand: 3, shoulder: 2, ribs: 2.5, elbow: 2.5, hamstring: .35, knee: .7, neck: 1, quad: .3, groin: .4, chest: .6, arm: 1, toe: 1.6 }, RB: { ankle: 1.4, hand: 1.7, toe: 1.7, shoulder: .8, groin: 1.4, chest: .5, hip: .5 }, WR: { hamstring: 1.4, foot: 1.6, head: 1.2, knee: .75, neck: .5, elbow: .5, arm: .5, groin: 1.4 }, TE: { head: 1.2, foot: 1.7, neck: 1.1, back: 1.4, core: .8 },
  OL: { ankle: 1.4, knee: 1.35, hamstring: .35, quad: .5, groin: .7, elbow: 1.6, arm: 1.5, back: 1.1, ribs: .4 }, DL: { knee: 1.45, calf: 1.7, hamstring: .45, head: .5, arm: 1.6, chest: 1.3, back: 1.1, toe: .8 }, LB: { hamstring: 1.25, hip: 1.6, groin: 1.5, chest: 1.3, ankle: .95, shoulder: .8, foot: .6 }, DB: { hamstring: 1.55, quad: 1.4, neck: 1.4, ankle: .7, knee: .85, hip: 1.3, arm: .6, elbow: .7 }, KP: { quad: 4, hip: 3.5, groin: 2, back: 3, hamstring: 1.4, head: .15, knee: .4, hand: .2, shoulder: .4 }
};
const INJG = { OT: 'OL', OG: 'OL', C: 'OL', EDGE: 'DL', DT: 'DL', CB: 'DB', S: 'DB', K: 'KP', P: 'KP' };
// name an injury that keeps him out wk weeks
G.injPick = (p, wk) => { wk = clamp(wk, 0, 37); const m = INJP[INJG[p.pos] || p.pos] || {}, l = INJ.filter(x => wk >= x[1] && wk <= x[2]); return G.wpick(l, x => x[3] * (m[x[4]] || 1)); };
// what is wrong with him. Anyone hurt before injuries had names gets one that fits the time he has left.
G.injN = p => { if (!p.inj) return ''; if (!p.ij) p.ij = G.injPick(p, Math.max(p.inj - 1, p.ir ? 4 : 0, 0))[0]; return p.ij; };
G.injCap = p => { const n = G.injN(p); return n && n[0].toUpperCase() + n.slice(1); };
// "a torn ACL", "an ankle fracture", "cramps"
G.injA = n => /^(cramps|back spasms|turf toe|plantar|(bruised|cracked) ribs)/.test(n) ? n : (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n;
G.backAt = p => {
  const k = p.inj || 0, wk = S.phase === 'week' || S.phase === 'pre', po = S.phase === 'playoffs'; if (!wk && !po) return { nx: S.phase === 'camp' ? 1 + k : k > HEAL ? 1 + k - HEAL : 0 };
  const now = po ? 19 + S.pr : S.week; let w = now + k; const early = now < 22; if (early && w > 22) w--; const T = S.T[p.t], out = po && T && !(S.pg || []).some(g => g.a === p.t || g.h === p.t) && !(S.pr === 0 && T.po && T.seed === 1); if (p.ir && !p.ir.ret || out) w = Math.max(w, 23);      // nothing left to come back to this year
  if (p.ir && p.ir.ret && w < 23) { let n = IR_MIN - p.ir.n, v = now; for (; n > 0 && v < 23; v++) { const g = v < 19 ? G.gameOf(p.t, v) : 1; if (g && !g.done) n--; } w = Math.max(w, v); }
  if (w > 22) { const r = k - ((early ? 24 : 23) - now) - HEAL; return { nx: r > 0 ? 1 + r : 0, over: 1 }; } return w > 18 ? { pr: w - 19 } : { w };
};
G.outLab = p => { const b = G.backAt(p); return b.over ? 'Out season' : b.nx == null ? `Out ${p.inj} wk` : b.nx ? `Back Week ${b.nx}` : 'Ready for camp'; };
G.backNote = p => {
  const b = G.backAt(p), T = S.T[p.t], vs = w => { const g = T && G.gameOf(p.t, w); return g ? ` ${g.a === p.t ? 'at' : 'against'} the ${S.T[g.a === p.t ? g.h : g.a].nick}` : ''; };
  if (b.nx != null) return (b.over ? p.ir && !p.ir.ret ? 'He went on injured reserve without a return, so his season is over. ' : 'Out for the rest of this season. ' : '') + (!b.nx ? 'He should be ready for training camp.' : b.nx === 1 ? 'He should be ready for Week 1.' : `He should be back in Week ${b.nx}${['fa', 'scout', 'draft', 'camp'].includes(S.phase) ? '' : ' next season'} and miss the first ${b.nx - 1 === 1 ? 'week' : b.nx - 1 + ' weeks'}.`);
  const ir = p.ir && G.backAt({ ...p, ir: 0 }), late = ir && (ir.w || 19 + ir.pr) < (b.w || 19 + b.pr) ? ` Injured reserve keeps him out at least ${IR_MIN} games.` : '';
  if (b.pr != null) return `He could be back for the ${['wild card round', 'divisional round', 'conference title game', 'Super Bowl'][b.pr]}${T ? `, if the ${T.nick} are still playing` : ''}.${late}`;
  if (p.ir && !p.inj && b.w === S.week) return `He is healthy and can come off injured reserve now.`;
  if (T && !vs(b.w)) return `He should be healthy by Week ${b.w}, a bye, so his next game is Week ${b.w + 1}${vs(b.w + 1)}.${late}`; return `He should be back in Week ${b.w}${vs(b.w)}.${late}`;
};
G.irReady = t => G.irOpen() ? G.irs(t).filter(p => !G.irNo(p)).sort((a, b) => b.ovr - a.ovr) : [];
G.irReset = () => { for (const p of G.all()) { if (p.ir) p.ir = 0; if (p.elv) p.elv = 0; } for (const t in S.T) { S.T[t].irU = S.T[t].irP = 0; G.auto(t, true); } };
G.all = () => Object.values(S.P);
G.user = () => S.U;
G.ut = () => S.U.team;                                         // user team or null
G.gm = () => S.U.mode === 'gm' && !!S.U.team;
G.full = t => { const x = S.T[t]; return x.city + ' ' + x.nick; };
G.absw = () => (S.year - START - (['fa', 'scout', 'draft', 'camp'].includes(S.phase) ? 1 : 0)) * 60 + (S.phase === 'week' ? S.week : ({ pre: 0, playoffs: 19 + (S.pr || 0), end: 24, staff: 25, resign: 27, fa: 29, scout: 33, draft: 36, camp: 38, out: 5 })[S.phase] || 0);
G.last = n => { const a = n.split(' '); return /^(Jr\.?|Sr\.?|II|III|IV|V)$/.test(a[a.length - 1]) && a.length > 2 ? a[a.length - 2] : a[a.length - 1]; };
G.money = k => { if (!Math.round(k)) return '$0'; const a = Math.abs(k), s = k < 0 ? '-' : ''; return a >= 1000 ? s + '$' + (a / 1000).toFixed(a >= 99950 ? 0 : a < 2995 ? 2 : 1) + 'M' : s + '$' + Math.round(a) + 'K'; };
G.news = (txt, tag = 'League', big = 0) => { S.news.unshift({ y: S.year, w: S.phase === 'week' ? S.week : S.phase, t: txt, g: tag, b: big, ...(S.phase === 'playoffs' ? { r: S.pr } : {}) }); if (S.news.length > 160) S.news.length = 160; };
G.diff = () => (S.U.diff - 50) / 50;                           // -1 forgiving .. +1 brutal

// ---------- roster moves ----------
G.place = (p, t) => { G.unplace(p); p.t = t; p.ps = 0; p.pk = 0; p.block = 0; if (t !== 'FA' && t !== 'RET') { S.R[t].push(p.i); if (p.trd) p.trd = p.trd.filter(e => e[0] !== t); G.slot(p, t); } };
// put a new man on the depth chart behind everyone at least as good, without touching the order you set
G.slot = (p, t) => { const d = S.T[t] && S.T[t].dep; if (!d || p.ir) return; const l = d[p.pos] = d[p.pos] || []; if (l.includes(p.i)) return; const k = l.findIndex(i => S.P[i] && S.P[i].ovr < p.ovr); k < 0 ? l.push(p.i) : l.splice(k, 0, p.i); };
G.unplace = p => { if (p.ir) p.ir = 0; if (p.wv) p.wv = 0; if (S.R[p.t]) { S.R[p.t] = S.R[p.t].filter(i => i !== p.i); S.PS[p.t] = S.PS[p.t].filter(i => i !== p.i); const d = S.T[p.t].dep; if (d) for (const k in d) d[k] = d[k].filter(i => i !== p.i); } };
// practice squad: 16 spots, at most 6 for players with more than two accrued seasons
const PS_MAX = 16, PS_VET = 6;
// What counts is accrued seasons: years with six or more weeks on a roster, not years in the league. p.ac holds the ones that differ, from real rosters.
G.acc = p => { if (p.ac === undefined && !p.gen && p.ex > 2) { G._ac = G._ac || Object.fromEntries(DATA.players.filter(q => q.ac !== undefined).map(q => [q.i, [q.ac, q.ex]])); const a = G._ac[p.i]; if (a) p.ac = a[0] + Math.max(0, p.ex - a[1]); } return p.ac ?? p.ex; };
G.yng = p => G.acc(p) <= 2;
G.psVets = t => G.pss(t).filter(p => !G.yng(p)).length;
G.psVetOk = (p, t) => G.yng(p) || G.psVets(t) < PS_VET;
G.toPS = (p, t) => { G.unplace(p); p.t = t; p.ps = 1; S.PS[t].push(p.i); if (!p.con) p.con = G.minCon(p, 1); };
G.retire = p => { G.unplace(p); p.t = 'RET'; p.con = null; p.ry = S.year; };

// ---------- effective rating ----------
G.eff = p => p.ovr + (p.formW > 0 ? p.form : 0) + clamp((p.mor - 60) / 22, -2.2, 1.6);
G.auto = (t, keepOrder) => {
  const d = S.T[t].dep = S.T[t].dep || {}, ros = G.act(t);
  for (const pos of POS) {
    const l = ros.filter(p => p.pos === pos);
    if (keepOrder && d[pos]) { const o = d[pos].filter(i => l.some(p => p.i === i)); for (const p of l.filter(p => !o.includes(p.i)).sort((a, b) => b.ovr - a.ovr)) { const k = o.findIndex(i => S.P[i].ovr < p.ovr); k < 0 ? o.push(p.i) : o.splice(k, 0, p.i); } d[pos] = o; }
    else d[pos] = l.sort((a, b) => (b.ovr + (b.snaps ? 2 : 0)) - (a.ovr + (a.snaps ? 2 : 0))).map(p => p.i);
  }
};
const SUBS = { OT: ['OG', 'C'], OG: ['C', 'OT'], C: ['OG', 'OT'], EDGE: ['DT', 'LB'], DT: ['EDGE'], LB: ['S', 'EDGE'], CB: ['S'], S: ['CB', 'LB'], RB: ['WR'], WR: ['TE', 'RB'], TE: ['OT', 'WR'], QB: ['RB'], K: ['P'], P: ['K'] };
// ---------- game day: practice squad elevations and inactives ----------
// Two elevations a game, three per player in the regular season, no limit in the playoffs. 48 dress with eight linemen, 47 without.
const EL_GAME = 2, EL_MAX = 3, DEPTH = { QB: 2, RB: 2, WR: 4, TE: 2, OT: 3, OG: 3, C: 1, EDGE: 3, DT: 3, LB: 3, CB: 3, S: 3, K: 1, P: 1 }, DRESS = { QB: 2, RB: 3, WR: 5, TE: 3, OT: 4, OG: 3, C: 2, EDGE: 4, DT: 4, LB: 5, CB: 5, S: 4, K: 1, P: 1 }, isOL = p => ['OT', 'OG', 'C'].includes(p.pos);
G.fit4 = p => !p.inj && !p.hold;
G.elOk = p => p.ps && G.fit4(p) && (S.phase === 'playoffs' || (p.elv || 0) < EL_MAX);
G.picksGd = t => t === G.ut() && S.U.role === 'hc';                // this team's game-day list is the user's to set
G.gdy = () => { const U = S.U, k = S.year * 100 + S.week; if (!U.gdy || U.gdy.k !== k || U.gdy.t !== U.team) U.gdy = { k, t: U.team, el: [], out: [] }; return U.gdy; };   // this week's choices, empty until he makes one
G.healthy = (t, pos, el = []) => G.act(t).filter(p => p.pos === pos && G.fit4(p)).length + el.filter(i => S.P[i].pos === pos).length;
G.els = t => {                                                   // who comes up this week
  const mine = G.picksGd(t), el = mine ? G.gdy().el.filter(i => S.P[i] && S.P[i].t === t && G.elOk(S.P[i])).slice(0, EL_GAME) : []; if (mine && !S.auto) return el;
  while (el.length < EL_GAME) { let b = null, bs = 0; for (const pos of POS) { const n = G.healthy(t, pos, el); if (n >= DEPTH[pos]) continue; const c = G.pss(t).filter(p => p.pos === pos && G.elOk(p) && !el.includes(p.i)).sort((x, y) => y.ovr - x.ovr)[0], w = (n < STARTERS[pos] ? 10 : 1) + DEPTH[pos] - n; if (c && w > bs) { b = c; bs = w; } } if (!b) break; el.push(b.i); }
  return el;
};
// The emergency third quarterback: on the 53 (never an elevated player), behind two healthy ones. He sits first because he can still play if both get hurt.
G.qb3 = (t, ok = G.act(t).filter(G.fit4)) => { const d = (S.T[t].dep || {}).QB || [], ix = p => { const k = d.indexOf(p.i); return k < 0 ? 99 : k; }, l = ok.filter(p => p.pos === 'QB' && !p.ps).sort((a, b) => ix(a) - ix(b) || b.ovr - a.ovr); return l.length > 2 ? l[2].i : 0; };
// Only one can be named, and only when exactly two others dress. If more than one sits, it is the highest on the depth chart.
G.emQB = (t, out, el = G.els(t)) => { const d = (S.T[t].dep || {}).QB || [], ix = p => { const k = d.indexOf(p.i); return k < 0 ? 99 : k; }, ok = G.act(t).filter(p => p.pos === 'QB' && !p.ps && G.fit4(p)), up = ok.filter(p => !out.includes(p.i)).length + el.filter(i => S.P[i].pos === 'QB' && !out.includes(i)).length; const s = ok.filter(p => out.includes(p.i)).sort((a, b) => ix(a) - ix(b) || b.ovr - a.ovr); return up === 2 && s.length ? s[0].i : 0; };
// Resting starters once nothing is at stake. Only 47 or 48 dress, so a starter can rest only where enough other healthy players are left to fill the lineup.
// From snap counts, 2021 to 2025: about three teams a year do it, always with a locked seed. They hold out 11 to 18 regulars, the quarterback every time, and the other positions a bit less often.
const RNEED = { QB: 1, RB: 2, WR: 4, TE: 2, OT: 2, OG: 2, C: 1, EDGE: 3, DT: 3, LB: 3, CB: 3, S: 2 };
G.restCap = (t, pos, el) => Math.max(0, G.healthy(t, pos, el) - (G.picksGd(t) && !S.auto ? G.gdy().out.filter(i => S.P[i] && S.P[i].pos === pos && G.fit4(S.P[i]) && !(G.gdy().rest || []).includes(i)).length : 0) - (RNEED[pos] || 99));
G.restPick = (t, el = G.els(t), pr = 1) => { const o = []; for (const pos in RNEED) { const l = (S.T[t].dep[pos] || []).map(i => S.P[i]).filter(p => p && p.t === t && !p.ps && !p.ir && G.fit4(p)).slice(0, Math.min(STARTERS[pos], G.restCap(t, pos, el))); for (const p of l) if (pr === 1 || pos === 'QB' || (p.i * 37 + S.year * 11) % 100 < pr * 100) o.push(p.i); } return o; };
G.restAI = t => { const L = S.phase === 'week' && S.week === 18 ? G.locks()[t] : 0; return L > 0 && (S.T[t].city.length * 13 + S.T[t].nick.charCodeAt(0) * 7 + S.year * 17) % 100 < 85; };
G.rests = (t, el = G.els(t)) => {                                // who is healthy but held out this week
  if (S.phase !== 'week') return []; if (!G.picksGd(t) || S.auto) return G.restAI(t) ? G.restPick(t, el, .82) : [];
  const n = {}; return G.restWish(t).filter(i => { const p = S.P[i]; n[p.pos] = (n[p.pos] || 0) + 1; return n[p.pos] <= G.restCap(t, p.pos, el); });
};
// everyone he asked to rest, best players first. Some may still have to dress and play.
G.restWish = t => S.phase === 'week' && G.picksGd(t) && !S.auto ? (G.gdy().rest || []).filter(i => { const p = S.P[i]; return p && p.t === t && !p.ps && !p.ir && G.fit4(p) && RNEED[p.pos]; }).sort((a, b) => S.P[b].ovr - S.P[a].ovr) : [];
G.restLow = (t, el = G.els(t), r = G.rests(t, el)) => G.restWish(t).filter(i => !r.includes(i));
G.restAll = t => Object.keys(RNEED).flatMap(pos => (S.T[t].dep[pos] || []).map(i => S.P[i]).filter(p => p && p.t === t && !p.ps && !p.ir && G.fit4(p)).slice(0, STARTERS[pos]).map(p => p.i));
// practice squad call-ups that would free the best of them: [[who comes up, who gets to rest]]
G.restRec = t => {
  const el = G.els(t).slice(), out = []; while (el.length < EL_GAME) { let b = null; for (const i of G.restLow(t, el)) { const p = S.P[i], c = G.pss(t).filter(q => q.pos === p.pos && G.elOk(q) && !el.includes(q.i)).sort((x, y) => y.ovr - x.ovr)[0]; if (c && G.restCap(t, p.pos, el.concat(c.i)) > G.rests(t, el).filter(x => S.P[x].pos === p.pos).length) { b = [c.i, i]; break; } } if (!b) break; out.push(b); el.push(b[0]); } return out;
};
// what more is possible past his picks: starters there is already room to rest, then call-ups that would free others
G.restMore = t => { const d = G.gdy(), old = d.rest || [], w = G.restWish(t); if (w.length < 6) return { free: [], rec: [] }; try { d.rest = [...new Set(w.concat(G.restAll(t)))]; const now = G.rests(t); if (w.some(i => !now.includes(i) && old.includes(i) && !G.restLow(t).includes(i))) return { free: [], rec: [] }; return { free: now.filter(i => !w.includes(i)), rec: G.restRec(t) }; } finally { d.rest = old; } };
// every useful call-up this week: his own picks first
G.restHelp = t => { const a = G.restWish(t).length ? G.restRec(t) : [], room = EL_GAME - G.els(t).length - a.length; return a.concat(room > 0 ? G.restMore(t).rec.filter(x => !a.some(y => y[0] === x[0] || y[1] === x[1])).slice(0, room) : []); };
G.sits = (t, el = G.els(t), picks = G.picksGd(t) ? G.gdy().out : [], rest = G.rests(t, el)) => {   // who does not dress: hurt players, his picks, then the staff fills the rest
  const all = G.act(t).concat(el.map(i => S.P[i])), hurt = all.filter(p => !G.fit4(p)), ok = all.filter(G.fit4), ol = () => ok.filter(p => isOL(p) && !out.includes(p.i)).length, out = []; const need = () => Math.max(0, ok.length - (ol() >= 8 ? 48 : 47));
  for (const i of picks) { const p = S.P[i]; if (out.length < need() && p && ok.includes(p) && !out.includes(i)) out.push(i); } const mine = out.length;
  const d = S.T[t].dep || {}, rk = p => { const k = (d[p.pos] || []).filter(i => { const q = S.P[i]; return q && ok.includes(q) && !out.includes(i); }).indexOf(p.i); return k < 0 ? 9 : k; };
  const qd = d.QB || [], qx = p => { const k = qd.indexOf(p.i); return k < 0 ? 99 : k; }; while (need() > out.length) { const q = ok.filter(p => p.pos === 'QB' && !p.ps && !out.includes(p.i)).sort((a, b) => qx(a) - qx(b) || b.ovr - a.ovr); if (q.length < 3) break; out.push((q.find(p => rest.includes(p.i)) || q[q.length - 1]).i); }      // two quarterbacks dress
  for (const p of rest.map(i => S.P[i]).sort((a, b) => b.ovr - a.ovr)) if (out.length < need() && p.pos !== 'QB' && !out.includes(p.i) && !(isOL(p) && ol() <= 8)) out.push(p.i);     // resting players do not need a uniform
  while (out.length < need()) { const n = ol(); const c = ok.filter(p => !out.includes(p.i) && !el.includes(p.i) && rk(p) >= STARTERS[p.pos] && !(isOL(p) && n <= 8)).map(p => [p, (rk(p) + 1 - DRESS[p.pos]) * 6 - p.ovr * .15])
      .sort((x, y) => y[1] - x[1])[0]; if (!c) break; out.push(c[0].i); }
  return { hurt: hurt.map(p => p.i), out, up: el.length, ok: ok.length, mine, max: ol() >= 8 ? 48 : 47 };
};
G.shorts = t => { const el = G.els(t); return POS.filter(pos => G.healthy(t, pos, el) < STARTERS[pos]); };       // positions without enough healthy starters
G.dayList = t => { const el = G.els(t), rest = G.rests(t, el), s = G.sits(t, el, undefined, rest); return { el, rest, low: G.restLow(t, el, rest), off: s.out.concat(s.hurt), em: G.emQB(t, s.out, el) }; };
const rs0 = (gd, q) => gd && gd.rest && gd.rest.length ? RNEED[q] || 1 : STARTERS[q];
// healthy lineup for a position; pulls emergency players from neighbours when thin
G.line = (t, pos, n) => {
  const d = S.T[t].dep || {}; let l = (d[pos] || []).map(i => S.P[i]).filter(p => p && p.t === t && !p.ps && !p.inj && !p.hold); const gd = G._gd, sit = p => !!gd && gd.off.includes(p.i), rs = p => !!gd && !!gd.rest && gd.rest.includes(p.i); let hold = [];
  if (gd) { const a0 = l.filter(p => !sit(p)), a1 = a0.filter(p => !rs(p)), a = pos === 'QB' && !a1.length ? a0 : a1; hold = a0.filter(p => !a.includes(p)); l = a.length || pos !== 'QB' || gd.el.some(i => S.P[i].pos === 'QB' && !S.P[i].inj && !sit(S.P[i])) ? a : l.filter(p => gd.em === undefined || p.i === gd.em); }        // the one emergency quarterback may come in when nobody else is left
  const el = gd ? gd.el : G.picksGd(t) && !S.auto && ['week', 'playoffs'].includes(S.phase) ? G.els(t) : null;
  if (el) { for (const i of el) { const p = S.P[i]; if (p.pos !== pos || p.inj || sit(p)) continue; const k = l.findIndex(q => q.ovr < p.ovr); k < 0 ? l.push(p) : l.splice(k, 0, p); } }     // an elevated player slots in ahead of anyone he is better than
  else if (l.length < n) l = l.concat(G.pss(t).filter(p => p.pos === pos && G.elOk(p)).sort((a, b) => b.ovr - a.ovr));
  if (gd && gd.low && gd.low.length) l = l.filter(p => !gd.low.includes(p.i)).concat(l.filter(p => gd.low.includes(p.i)));      // he wanted them to rest, so they play last
  l = l.slice(0, n); if (l.length < n) l.push(...hold.slice(0, n - l.length));          // too many hurt: a resting starter has to go in
  for (const q of SUBS[pos]) { if (l.length >= n) break; const x = (d[q] || []).map(i => S.P[i]).filter(p => p && !p.inj && !p.hold && !sit(p) && !rs(p) && !l.includes(p)).slice(rs0(gd, q)); for (const p of x) if (l.length < n) l.push(p); }
  while (l.length < n) l.push(G.ghost(pos));
  return l;
};
G.ghost = pos => ({ i: 0, n: 'Emergency ' + pos, pos, ovr: 48, pot: 48, sk: [48, 48, 48, 48, 48, 48], mor: 60, form: 0, formW: 0, st: {}, ghost: 1 });
const oop = (p, pos) => p.pos === pos ? 0 : -9;

// Unit ratings: every number in a game comes from these.
G.units = t => {
  const L = (pos, n) => G.line(t, pos, n), sk = (p, pos, ix) => { const e = G.eff(p) - p.ovr + oop(p, pos); return avg(ix, i => p.sk[i]) * .6 + p.ovr * .4 + e; };
  const qb = L('QB', 1)[0], rb = L('RB', 2), wr = L('WR', 4), te = L('TE', 2), ot = L('OT', 2), og = L('OG', 2), c = L('C', 1);
  const ed = L('EDGE', 3), dt = L('DT', 3), lb = L('LB', 3), cb = L('CB', 3), s = L('S', 2), k = L('K', 1)[0], pu = L('P', 1)[0];
  const W = (a, w, f) => sum(a, (x) => 0) + a.slice(0, w.length).reduce((q, x, i) => q + f(x) * w[i], 0) / sum(w);
  const ol = [...ot.map(p => ['OT', p]), ...og.map(p => ['OG', p]), ['C', c[0]]];
  const rec = W(wr, [.42, .32, .2, .06], p => sk(p, 'WR', [0, 1, 2, 3])), tr = W(te, [.85, .15], p => sk(p, 'TE', [1, 2, 3]));
  return {
    t, qb, rbs: rb, wrs: wr, tes: te, ol: ol.map(x => x[1]), eds: ed, dts: dt, lbs: lb, cbs: cb, ss: s, k, pu,
    q: G.eff(qb) + oop(qb, 'QB'), qa: sk(qb, 'QB', [1, 3]), qd: sk(qb, 'QB', [0, 2]), qp: sk(qb, 'QB', [4]), qm: qb.sk[5], qi: sk(qb, 'QB', [3]),
    rush: W(rb, [.72, .28], p => sk(p, 'RB', [0, 1, 2, 3])), rec, tr, recv: rec * .76 + tr * .24, deep: W(wr, [.45, .35, .2], p => sk(p, 'WR', [0, 4])), yac: W(wr, [.45, .35, .2], p => sk(p, 'WR', [5])),
    pb: W(ol, [.24, .24, .17, .17, .18], x => sk(x[1], x[0], [0, 3])), rb: W([...ol, ['TE', te[0]]], [.17, .17, .2, .2, .18, .08], x => x[0] === 'TE' ? sk(x[1], 'TE', [4]) : sk(x[1], x[0], [1, 2])),
    pr: W([...ed.map(p => ['EDGE', p]), ...dt.map(p => ['DT', p])], [.34, .28, .08, .18, .1, .02], x => sk(x[1], x[0], [0, 4])),
    rs: W([['DT', dt[0]], ['DT', dt[1]], ['EDGE', ed[0]], ['EDGE', ed[1]], ['LB', lb[0]], ['LB', lb[1]], ['S', s[0]]], [.2, .16, .13, .11, .17, .14, .09], x => x[0] === 'LB' ? sk(x[1], 'LB', [0, 2]) : x[0] === 'S' ? sk(x[1], 'S', [4, 5]) : sk(x[1], x[0], [1, 2])),
    cv: W([['CB', cb[0]], ['CB', cb[1]], ['CB', cb[2]], ['S', s[0]], ['S', s[1]], ['LB', lb[0]]], [.27, .22, .14, .16, .12, .09], x => x[0] === 'LB' ? sk(x[1], 'LB', [1]) : sk(x[1], x[0], [0, 1])),
    dd: W([['CB', cb[0]], ['CB', cb[1]], ['S', s[0]], ['S', s[1]]], [.25, .2, .32, .23], x => x[0] === 'S' ? sk(x[1], 'S', [2]) : sk(x[1], 'CB', [2])),
    kr: G.eff(k) + oop(k, 'K'), pn: G.eff(pu) + oop(pu, 'P')
  };
};
G.off = u => u.q * .36 + u.recv * .2 + u.pb * .2 + u.rb * .12 + u.rush * .12;
G.def = u => u.pr * .34 + u.cv * .4 + u.rs * .26;
G.str = t => { const u = G.units(t); const o = G.off(u), d = G.def(u); return { o, d, ovr: o * .55 + d * .45, u }; };
G.power = () => Object.keys(S.T).map(t => ({ t, ...G.str(t) })).sort((a, b) => b.ovr - a.ovr);

// ---------- contracts (thousands) ----------
// con.y rows: [year, base, proration, other bonus, guaranteed part of base, void]
G.cap = y => { if (!S.cap[y]) { let k = Math.max(...Object.keys(S.cap).map(Number)); while (k < y) { S.cap[k + 1] = Math.round(S.cap[k] * (1.055 + ((k * 7) % 5) * .006) / 100) * 100; k++; } } return S.cap[y]; };
// Real league minimums by seasons played: the 2026 ladder, up $45,000 a year through 2030, then growing with the cap.
G.minSal = (ex, y = S.year) => { const b = [885, 1005, 1075, 1145, 1215, 1215, 1215, 1300][clamp(ex, 0, 7)]; return y <= 2030 ? b + 45 * (y - 2026) : Math.round((b + 180) * Math.pow(G.cap(y) / G.cap(2030), .85)); };
G.minYrs = (p, yrs, y0 = S.year) => Array.from({ length: yrs }, (_, i) => G.minSal(p.ex + Math.max(0, y0 + i - S.year), y0 + i));     // his minimum in each year of a deal
G.minAvg = (p, yrs, y0 = S.year) => Math.ceil(sum(G.minYrs(p, yrs, y0)) / yrs);
G.row = (p, y) => p.con && p.con.y.find(r => r[0] === y);
G.hit = (p, y = S.year) => { const r = G.row(p, y); return r ? r[1] + r[2] + r[3] : 0; };
G.yrsLeft = (p, y = S.year) => p.con ? Math.max(0, p.con.end - y + 1) : 0;
G.expiring = p => p.con && p.con.end === S.year;
// Joining a team mid-season: he is paid only for the weeks left. con.fr = [year, share of the season already gone when he joined]
G.midCon = con => { const f = G.paid(S.year), r = con.y.find(x => x[0] === S.year); if (con.fr && con.fr[0] === S.year || f <= 0 || !['week', 'playoffs'].includes(S.phase) || !r) return con; for (const i of [1, 3, 4]) r[i] = Math.round(r[i] * (1 - f)); con.fr = [S.year, f]; return con; };
G.paidP = (p, y) => { const f = G.paid(y), c = p.con && p.con.fr; return !c || c[0] !== y ? f : c[1] >= 1 ? 1 : clamp((f - c[1]) / (1 - c[1]), 0, 1); };   // share of what this team owes him that is already paid
G.minCon = (p, yrs = 1, y0 = S.year) => { const y = []; for (let i = 0; i < yrs; i++) y.push([y0 + i, G.minSal(p.ex + i, y0 + i), 0, 0, 0, 0]); return G.midCon({ s: y0, end: y0 + yrs - 1, apy: y[0][1], tp: 'min', y }); };
// share of this year's salary already paid out
G.paid = y => y > S.year ? 0 : y < S.year ? 1 : S.phase === 'week' ? clamp((S.week - 1) / 18, 0, 1) : ['playoffs', 'end', 'staff', 'resign'].includes(S.phase) ? 1 : 0;
G.inCost = (p, y) => { const r = G.row(p, y); return r ? (r[1] + r[3]) * (1 - G.paidP(p, y)) : 0; };   // what a new team would owe
// After June 1 (camp on), a cut or trade leaves only this year's bonus on this year's cap. The rest lands next year.
G.postJ = y => y === S.year && ['camp', 'pre', 'week', 'playoffs'].includes(S.phase);
G.deadSum = (p, y = S.year) => { const [a, b] = G.dead(p, y); return a + b; };
G.dead = (p, y = S.year, j1 = false) => {                        // cut cost: [this year, next year]
  if (!p.con) return [0, 0]; let a = 0, b = 0; if (G.postJ(y)) j1 = true;
  for (const r of p.con.y) if (r[0] >= y) { if (j1 && r[0] > y) b += r[2]; else a += r[2]; a += r[5] ? 0 : Math.max(r[4], Math.round((r[1] + r[3]) * G.paidP(p, r[0]))); }
  return [a, b];
};
G.deadTr = (p, y = S.year) => { let a = 0, b = 0; for (const r of p.con ? p.con.y : []) if (r[0] >= y) { if (r[0] > y && G.postJ(y)) b += r[2]; else a += r[2]; a += Math.round((r[1] + r[3]) * G.paidP(p, r[0])); } return [a, b]; };       // what a trade leaves behind: [this year, next year]
G.deadTrade = (p, y = S.year) => G.deadTr(p, y)[0];
G.used = (t, y = S.year) => {
  const hits = G.ros(t).map(p => G.hit(p, y)).sort((a, b) => b - a), off = !['pre', 'week', 'playoffs', 'end'].includes(S.phase) && y === S.year || y > S.year;
  const top = off ? hits.slice(0, 51) : hits; const x = S.T[t]; return sum(top) + (x.dead[y] || 0);
};
G.rollOf = (t, y) => { const x = S.T[t]; if (x.roll[y] !== undefined || y !== S.year + 1) return x.roll[y] || 0; if (!['playoffs', 'end', 'staff', 'resign'].includes(S.phase)) return 0; return Math.round(clamp(G.cap(S.year) + (x.roll[S.year] || 0) - sum(G.ros(t), p => G.hit(p, S.year)) - (x.dead[S.year] || 0), -30000, 60000)); };
G.space = (t, y = S.year) => { const x = S.T[t]; let v = G.cap(y) + G.rollOf(t, y) - G.used(t, y); if (y > S.year) { const n = G.ros(t).filter(p => G.hit(p, y) > 0).length; v -= Math.max(0, 51 - n) * G.minSal(1, y); } return v; };
G.addDead = (t, y, v) => { if (v) S.T[t].dead[y] = (S.T[t].dead[y] || 0) + Math.round(v); };
G.mvPct = (pos, ovr, age) => {                                  // market value, % of cap per year
  const [top, ex] = MKT[pos], x = clamp((ovr - 61) / 36, 0, 1.03); let v = top * Math.pow(x, ex);
  if (pos === 'QB' && ovr < 79) v *= clamp((ovr - 62) / 17, .1, 1);
  const pk = PEAK[pos]; if (age > pk) v *= Math.max(.38, 1 - (age - pk) * (pos === 'QB' ? .06 : pos === 'RB' ? .11 : .09));
  return Math.max(v, .3);
};
G.mv = (p, y = S.year, ovr = p.ovr) => Math.max(G.minSal(p.ex, y), Math.round(G.cap(y) * G.mvPct(p.pos, ovr, G.age(p)) / 1000) * 10);
// Franchise tag, by the league's own formula: the average of the five biggest cap hits at the position in each of five seasons, added up and divided by the five salary caps, times the new cap.
// The five seasons end one before the season being played, because the league works from the last five published amounts. TAGH holds the real averages for 2020 to 2026 ($ thousands); later seasons are recorded as they finish.
// Computer teams rarely push money back the way real ones do, so their cap hits run high. For those seasons the biggest deals are counted at the share of yearly pay that real top cap hits came to from 2022 to 2026 (TAGR).
// Edge rushers are listed as ends or linebackers in real life, so the top ones are split between those two pools. That reproduces the official 2026 amounts.
const CAPH = { 2021: 182500, 2022: 208200, 2023: 224800, 2024: 255400, 2025: 279200 }, TAGH = { QB: [29333, 29672, 33982, 31559, 43062, 47395, 45854], RB: [9531, 9705, 11825, 12833, 10682, 11311, 13161], WR: [18194, 18220, 18266, 21241, 28314, 26809, 29132], TE: [10836, 7364, 11750, 12719, 14779, 16881, 13154], OL: [17490, 15902, 18100, 22243, 24677, 24575, 26790], DT: [20228, 15750, 21717, 23439, 22448, 24458, 30477], CB: [16746, 14351, 16295, 14479, 18930, 17489, 23319], S: [13348, 14556, 14789, 15427, 18817, 15570, 21336], KP: [4887, 4306, 5169, 5279, 5747, 5702, 6175], EDGE: [18903, 17492, 16294, 17403, 23207, 22516, 23530], LB: [19539, 19650, 18194, 20300, 24898, 25775, 27806] };
const TAGR = { QB: .73, RB: .76, WR: .76, TE: .84, OL: .92, EDGE: .76, DT: .9, LB: .8, CB: .76, S: .9, KP: .99 };
const tagK = pos => pos === 'OT' || pos === 'OG' || pos === 'C' ? 'OL' : pos === 'K' || pos === 'P' ? 'KP' : pos;
G.tagTop = () => { const h = {}; for (const p of G.all()) if (S.T[p.t] && p.con && !p.ps) (h[tagK(p.pos)] = h[tagK(p.pos)] || []).push(p.con.apy); const o = {}; for (const k in h) h[k].sort((a, b) => b - a); const e = (h.EDGE || []).slice(0, 10), top = (l, k) => Math.round(avg(l.slice(0, 5)) * TAGR[k]); for (const k in h) o[k] = top(h[k], k); o.EDGE = top(e.filter((_, i) => i % 2), 'EDGE'); o.LB = top(e.filter((_, i) => !(i % 2)).concat(h.LB || []).sort((a, b) => b - a), 'LB'); return o; };
G.tagRec = () => { (S.tg = S.tg || {})[S.year] = G.tagTop(); };
G.tagHit = (k, y) => { if (y <= 2025) return TAGH[k][y - 2020]; if (S.tg && S.tg[y]) return S.tg[y][k]; const n = G._tt && G._tt[0] === S.year + S.phase + S.week ? G._tt[1] : (G._tt = [S.year + S.phase + S.week, G.tagTop()])[1]; return (TAGH[k][6] / G.cap(2026) + n[k] / G.cap(S.year)) / 2 * G.cap(y); };      // a season played before the game kept these: between the real level and today's
G.tagBase = (pos, y = S.year + 1) => { const k = tagK(pos); let a = 0, c = 0; for (let i = 1; i <= 5; i++) { a += G.tagHit(k, y - 1 - i); c += CAPH[y - i] || G.cap(y - i); } return Math.round(a / c * G.cap(y)); };
// What it costs for one player: never under 120% of this year's cap hit. A third tag in a row is 144%, or the quarterback amount if that is more.
G.tagCost = p => { const b = G.tagBase(p.pos), h = G.hit(p, S.year); return Math.round(p.con && p.con.tp === 'tag' && p.tgn >= 2 ? Math.max(G.tagBase('QB'), b * 1.2, h * 1.44) : Math.max(b, h * 1.2)); };
// Build a veteran deal. shape: 'flat' | 'even' (rises a little) | 'back' | 'front'; bonus = signing bonus share of total; voids = void years added
G.makeCon = (p, yrs, apy, o = {}) => {
  const y0 = o.y0 || S.year, mn = G.minYrs(p, yrs, y0), ms = sum(mn), total = Math.max(Math.round(apy * yrs), ms), gp = clamp(o.gtd ?? .45, 0, 1), voids = o.voids || 0;
  // no salary can be under the minimum, so a small deal has less room for a bonus
  let bonus = Math.min(total - ms, Math.round(total * clamp(o.bonus ?? gp * .6, 0, .7))); const n = Math.min(5, yrs + voids), pr = Math.round(bonus / n);
  const w = []; for (let i = 0; i < yrs; i++) w.push(o.shape === 'flat' ? 1 : o.shape === 'front' ? yrs - i * .55 : o.shape === 'back' ? 1 + i * .75 * Math.min(1, 5 / yrs) : 1 + i * .22 * Math.min(1, 5 / yrs));      // a very long deal does not climb without end
  const y = [], sal = mn.slice(), at = new Set(); let left = total - bonus;      // share the salary out by shape, holding any year that would fall under the minimum at it
  for (let k = 0; k <= yrs; k++) { const o2 = w.map((_, i) => i).filter(i => !at.has(i)), t2 = sum(o2, i => w[i]), c2 = left - sum([...at], i => mn[i]), lo = o2.filter(i => c2 * w[i] / t2 < mn[i]); if (lo.length) { lo.forEach(i => at.add(i)); continue; } let r = c2; o2.forEach((i, z) => { sal[i] = z === o2.length - 1 ? r : Math.round(c2 * w[i] / t2); r -= sal[i]; }); break; }
  for (let i = 0; i < yrs; i++) y.push([y0 + i, sal[i], i < n ? pr : 0, 0, 0, 0]);
  for (let i = 0; i < voids && yrs + i < 5; i++) y.push([y0 + yrs + i, 0, pr, 0, 0, 1]);
  let g = Math.max(0, total * gp - bonus); for (const r of y) { if (r[5]) continue; const q = Math.min(g, r[1]); r[4] = Math.round(q); g -= q; }
  return { s: y0, end: y0 + yrs - 1, apy: Math.round(total / yrs), tp: 'vet', g: Math.round(total * gp), y, ...(o.ntc ? { ntc: 1 } : {}), ...(o.ntag ? { ntag: 1 } : {}) };
};
G.extend = (p, con) => {                                        // new years appended after current deal, bonus spread from now
  const cur = p.con; if (!cur || cur.end < S.year) { p.con = con; return; }   // an expiring deal still owes this season and any void years
  const keep = cur.y.filter(r => r[0] >= S.year && !r[5]), old = cur.y.filter(r => r[5]); const y = keep.map(r => r.slice());
  for (const r of con.y) { const e = y.find(q => q[0] === r[0]); if (e) { e[1] = Math.max(e[1], r[1]); e[2] += r[2]; e[4] = Math.max(e[4], r[4]); } else y.push(r.slice()); }
  for (const r of old) { const e = y.find(q => q[0] === r[0]); if (e) e[2] += r[2]; else y.push(r); }
  y.sort((a, b) => a[0] - b[0]); p.con = { ...con, s: S.year, y, fr: cur.fr };
};
G.restructure = (p, voids = 0, test = false) => {               // base to bonus
  const r = G.row(p, S.year); if (!r) return 0; const m = G.minSal(p.ex), conv = r[1] - m; if (conv < 500) return 0;
  const left = p.con.y.filter(x => x[0] >= S.year && !x[5]).length, n = Math.min(5, left + voids), sv = Math.round(conv - conv / n); if (n < 2) return 0; if (test) return sv;
  r[1] = m; r[4] = Math.min(r[4], m); const pr = Math.round(conv / n);
  for (let i = 0; i < n; i++) { let e = p.con.y.find(x => x[0] === S.year + i); if (!e) { e = [S.year + i, 0, 0, 0, 0, 1]; p.con.y.push(e); } e[2] += pr; }
  p.con.rs = S.year; return sv;
};
G.cut = (p, j1 = false, quiet = false) => {
  const t = p.t; if (!S.T[t]) return; const wc = G.ai(t) && !p.ps && G.wvRule(p) ? G.wvCon(p) : null; G._wc = !p.ps && p.con ? { i: p.i, con: G.wvCon(p) } : null; if (!p.ps) { const [a, b] = G.dead(p, S.year, j1); G.addDead(t, S.year, a); G.addDead(t, S.year + 1, b); if (a + b > 8000 || p.ovr >= 82) G.news(`${G.full(t)} release ${p.pos} ${p.n}.`, 'Transactions', p.ovr >= 82); if (t === G.ut() && !quiet) G.log('cut', p, t); }
  G.unplace(p); p.t = 'FA'; p.ps = 0; p.con = null; p.req = 0; p.hold = 0; p.cb = [t, S.year]; if (wc) { p.wv = 1; (S.wv = S.wv || []).push({ i: p.i, from: t, con: wc }); }
};
G.log = (k, p, t, x = {}) => { S.txn.unshift({ y: S.year, w: S.phase === 'week' ? 'Week ' + S.week : S.phase, k, n: p ? p.n : '', pos: p ? p.pos : '', i: p ? p.i : 0, t, ...x }); if (S.txn.length > 250) S.txn.length = 250; };
G.sign = (p, t, con, ext) => { if (ext && p.t === t) G.extend(p, con); else { G.place(p, t); p.con = G.midCon(con); } p.mor = clamp(p.mor + 8, 0, 100); p.pay = 0; p.hold = 0; p.req = 0; G.auto(t, t === G.ut()); };

// ---------- direction: what each AI front office is trying to do ----------
G.direction = t => {
  const x = S.T[t], pw = S.pw && S.pw[t] ? S.pw[t] : 16, w = x.w + x.t2 * .5, g = x.w + x.l + x.t2, wp = g ? w / g : .5, qb = G.line(t, 'QB', 1)[0];
  const age = avg(G.ros(t).filter(p => p.ovr >= 76), G.age) || 27; let s = (17 - pw) * .09 + (g >= 4 ? (wp - .5) * Math.min(g, 12) * .32 : (x.lw || .5) * 1.4 - .7) + (qb.ovr - 80) * .05 - (age < 26 ? .15 : 0);
  if (g >= 13 && wp < .3) s -= 1; if (['resign', 'fa', 'scout', 'draft', 'camp', 'staff'].includes(S.phase)) s = (17 - pw) * .09 + ((x.lw || .5) - .5) * 2.6 + (qb.ovr - 80) * .05;
  return s > .95 ? 'contend' : s > .2 ? 'push' : s > -.6 ? 'middle' : s > -1.4 ? 'rebuild' : 'tank';
};
G.dirName = { contend: 'All in', push: 'Playoff push', middle: 'Undecided', rebuild: 'Rebuilding', tank: 'Selling everything' };
if (typeof module !== 'undefined') module.exports = {};
