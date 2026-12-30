// League running: schedule, standings, AI front offices, trades, free agency, draft, development, coaches, awards.
G.capY = () => ['end', 'staff', 'resign'].includes(S.phase) ? S.year + 1 : S.year;     // the cap year decisions hit
G.draftY = () => ['fa', 'scout', 'draft'].includes(S.phase) ? S.year : S.year + 1;       // next draft to happen
G.deadline = 9;                                                 // the Tuesday after this week's games, so the window is still open until you play the next one
G.canTrade = () => S.phase === 'pre' || S.phase === 'week' && S.week <= G.deadline + 1 || ['resign', 'fa', 'scout', 'draft', 'camp'].includes(S.phase);

// ---------- schedule ----------
// Future seasons use the real NFL formula. Opponents: own division twice, one division from the same conference on a 3-year cycle,
// one from the other conference on a 4-year cycle, and three games against teams that finished in the same place (two in conference, one out).
// The cycles and who hosts come from the real 2021 to 2026 schedules: every time two divisions meet again, home and away flip.
// Each 4 x 4 block is 16 bits, row = first division's teams in alphabetical order, bit on = that team is at home.
const ROT = { D: ['East', 'North', 'South', 'West'], in3: [[0, 2, 1, 3], [0, 1, 2, 3], [0, 3, 1, 2]], x4: [[2, 1, 3, 0], [1, 2, 0, 3], [0, 3, 2, 1], [3, 0, 1, 2]],
  inH: [['33cc', '6699', '33cc', '9966'], ['cc33', '6699', '33cc', '9966'], ['9966', '33cc', '6699', '33cc']], xH: [['cc33', '9966', '33cc', 'c33c'], ['6699', '33cc', 'cc33', '3cc3'], ['33cc', 'cc33', '6699', '3cc3'], ['cc33', '33cc', 'cc33', '6996']],
  pl: { AFC: ['EW NE SN WS', 'EW NS SE WN', 'EN NW SE WS', 'EN NS SW WE', 'ES NW SN WE', 'ES NE SW WN'], NFC: ['EN NS SW WE', 'EW NS SE WN', 'ES NE SW WN', 'EW NE SN WS', 'ES NW SN WE', 'EN NW SE WS'] } };   // away division, then home
// Which conference hosts the 17th game. It alternates by year, and the league plans to flip the hosts every eight years, first in 2029.
const afcNine = y => (y % 2 === 1) !== (Math.floor((y - 2021) / 8) % 2 === 1);
G.matchups = y => {
  const dv = (c, i) => Object.keys(S.T).filter(t => S.T[t].conf === c && S.T[t].div === ROT.D[i]).sort(), at = (c, i, p) => dv(c, i).sort((a, b) => S.T[a].pl - S.T[b].pl)[p], out = [], n = y - 2021, C = ['AFC', 'NFC'];
  const block = (A, B, hex, flip) => { const m = parseInt(hex, 16); A.forEach((a, i) => B.forEach((b, j) => { const h = (m >> (i * 4 + j) & 1) ^ flip; out.push(h ? [b, a] : [a, b]); })); };
  for (const c of C) for (let i = 0; i < 4; i++) { const d = dv(c, i); for (const a of d) for (const b of d) if (a !== b) out.push([a, b, 1]); }
  const k3 = n % 3, f3 = Math.floor((y - 2024) / 3) & 1; C.forEach((c, ci) => { const q = ROT.in3[k3]; for (const z of [0, 1]) block(dv(c, q[z * 2]), dv(c, q[z * 2 + 1]), ROT.inH[k3][ci * 2 + z], f3); });
  const k4 = (n + 2) % 4, f4 = Math.floor((y - 2023) / 4) & 1; for (let i = 0; i < 4; i++) block(dv('AFC', i), dv('NFC', ROT.x4[n % 4][i]), ROT.xH[k4][i], f4);
  for (const c of C) for (const e of ROT.pl[c][n % 6].split(' ')) for (let p = 0; p < 4; p++) out.push(['ENSW'.indexOf(e[0]), 'ENSW'.indexOf(e[1])].map(i => at(c, i, p)));
  for (let i = 0; i < 4; i++) for (let p = 0; p < 4; p++) { const a = at('AFC', i, p), b = at('NFC', ROT.x4[(n + 2) % 4][i], p); out.push(afcNine(y) ? [b, a] : [a, b]); }
  return out;
};
// Puts the 272 games into 18 weeks. Starts from any legal calendar, then keeps trading games between two weeks while it gets better.
// Byes in weeks 5 to 14 and never more than 6 teams, division games only in Week 18, no quick rematches, few three-game trips, Detroit and Dallas home on Thanksgiving, the champion home in week 1, teams that share a stadium rarely home together.
// ---------- the NFL calendar: week 1 is the Thursday after Labor Day, and the holidays fall where they fall ----------
G.thu = (y, w) => { const d = new Date(Date.UTC(y, 8, 1)).getUTCDay(); return Date.UTC(y, 8, 1 + (8 - d) % 7 + 3 + (w - 1) * 7); };
G.thxW = y => { const d = new Date(Date.UTC(y, 10, 1)).getUTCDay(), t = Date.UTC(y, 10, 1 + (11 - d) % 7 + 21); return Math.round((t - G.thu(y, 1)) / 6048e5) + 1; };   // week 12, or 13 when Labor Day comes early
G.xmas = y => { const t = Date.UTC(y, 11, 25), d = new Date(t).getUTCDay(), k = (t - G.thu(y, 1)) / 864e5; return { d, w: Math.floor(k / 7) + 1 + (d === 2 || d === 3 ? 1 : 0), n: d === 2 || d === 3 ? 2 : 3 }; };   // three games, two when it is midweek
const SLOTN = { KO: 'season opener', TNF: 'Thursday night', SNF: 'Sunday night', MNF: 'Monday night', TE: 'Thanksgiving Eve', TG: 'Thanksgiving', BF: 'Black Friday', XM: 'Christmas Day', SAT: 'Saturday' };
const EARLY = ['TNF', 'TE', 'TG', 'BF'];
G.dateOf = g => { if (g.s === 'INT') return new Date(G.thu(S.year, g.w) + 864e5 * Math.floor(G.kick(g) / 1440)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }); if (g.w === 18 && !g.s && S.week < 18) return ''; const t = g.s === 'XM' ? Date.UTC(S.year, 11, 25) : G.thu(S.year, g.w) + 864e5 * ({ KO: S.year === 2026 ? -1 : 0, TNF: 0, TG: 0, TE: -1, BF: 1, SAT: 2, MNF: 4 }[g.s] ?? 3); return new Date(t).toLocaleDateString('en-US', { timeZone: 'UTC', ...(['TNF', 'SNF', 'MNF', 'SAT', 'BF'].includes(g.s) ? {} : { weekday: 'short' }), month: 'short', day: 'numeric' }); };
// Kickoff times, in minutes from midnight Eastern on the Thursday of that week. This season's are the real ones. Later seasons follow the real windows (2024 to 2026): most Sunday games at 1:00, home teams out west at 4:05 or 4:25, one or two big games at 4:25.
const WESTT = ['SEA', 'SF', 'LA', 'LAC', 'LV', 'ARI', 'DEN'], hsh = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; }, atT = (d, h, m) => d * 1440 + h * 60 + m;
const POT = [[atT(2, 16, 30), atT(2, 20, 10), atT(3, 13, 0), atT(3, 16, 30), atT(3, 20, 15), atT(4, 20, 15)], [atT(2, 16, 30), atT(2, 20, 10), atT(3, 15, 0), atT(3, 18, 30)], [atT(3, 15, 0), atT(3, 18, 30)], [atT(3, 18, 30)]];
G.kicks = w => {
  const l = S.sched.filter(x => x.w === w), set = (x, t) => { x.k = [x.s, t]; }, real = S.year === START && DATA.league.kick || {}, bad = x => !x.k || x.k[0] !== x.s, id = x => hsh(x.a + x.h + S.year), fresh = l.filter(x => !x.s).every(bad);
  const grp = (s, ts) => { const q = l.filter(x => x.s === s); if (q.some(bad)) q.sort((a, b) => WESTT.includes(a.h) - WESTT.includes(b.h) || id(a) - id(b)).map((x, i, z) => z.length === 3 && SHARE[z[1].h] === z[2].h ? z[[1, 0, 2][i]] : x).forEach((x, i) => set(x, ts[Math.min(i, ts.length - 1)])); };
  if (S.year === START) for (const x of l) { const t = real[`${w}|${x.a}|${x.h}`], day = { XM: 1, SAT: 2, '': 3, INT: 0 }[x.s]; if (t && (bad(x) || x.k[1] !== t) && day !== undefined && (x.s === 'INT' || Math.floor(t / 1440) === day)) set(x, t); }
  const xd = Math.round((Date.UTC(S.year, 11, 25) - G.thu(S.year, w)) / 864e5); grp('XM', [atT(xd, 13, 0), atT(xd, 16, 30), atT(xd, 20, 15)]); grp('SAT', w === 18 ? [atT(2, 13, 0), atT(2, 16, 30), atT(2, 20, 0)] : [atT(2, 16, 30), atT(2, 20, 0)]);
  for (const x of l) if (x.s && bad(x)) set(x, x.s === 'INT' ? x.c === 'Melbourne' ? atT(0, 20, 35) : /Rio|Sao/.test(x.c) ? atT(3, 16, 25) : x.c === 'Mexico' ? l.some(z => z.s === 'SNF') ? atT(3, 16, 25) : atT(3, 20, 20) : atT(3, 9, 30) : x.s === 'TG' ? x.h === 'DET' ? atT(0, 13, 0) : x.h === 'DAL' ? atT(0, 16, 30) : atT(0, 20, 20) : { KO: atT(S.year === 2026 ? -1 : 0, 20, 20), TNF: atT(0, 20, 15), TE: atT(-1, 20, 15), BF: atT(1, 15, 0), SNF: atT(3, 20, 20), MNF: atT(4, 20, 15) }[x.s]);
  const sun = l.filter(x => !x.s), nw = sun.filter(bad); if (!nw.length) return;
  if (S.year === START && w < 18) { for (const x of nw) set(x, WESTT.includes(x.h) ? atT(3, 16, 5) : atT(3, 13, 0)); return; }
  if (!fresh) { for (const x of nw) set(x, WESTT.includes(x.h) ? atT(3, 16, 25) : atT(3, 13, 0)); return; }       // a game that lost its night slot
  let n5 = 0, late = 0; const E = atT(3, 13, 0), dv = x => S.T[x.h].conf + S.T[x.h].div;
  if (w === 18) { const ds = [...new Set(nw.map(dv))].sort((a, b) => b.endsWith('West') - a.endsWith('West') || hsh(a + S.year) - hsh(b + S.year)); const on = new Set(); for (const d of ds) if (late < Math.floor(nw.length / 2) - 1 || d.endsWith('West')) { on.add(d); late += nw.filter(x => dv(x) === d).length; } for (const x of nw) set(x, on.has(dv(x)) ? atT(3, 16, 25) : E); return; }     // rivals in one division play at the same time
  for (const x of nw.slice().sort((a, b) => id(a) - id(b))) if (WESTT.includes(x.h)) { set(x, n5 < 2 && id(x) % 2 ? (n5++, atT(3, 16, 5)) : atT(3, 16, 25)); late++; }
  const ot = nw.filter(x => !WESTT.includes(x.h)).sort((a, b) => G.draw(b) - G.draw(a)), up = clamp(4 - late, nw.some(x => x.k && x.k[1] === atT(3, 16, 25) && !bad(x)) ? 0 : 1, 2); ot.forEach((x, i) => set(x, i < up ? atT(3, 16, 25) : E));
};
G.kick = x => {
  if (x.w === undefined) { if (!x.k) { const q = S.pg.slice().sort((a, b) => hsh(a.a + a.h) - hsh(b.a + b.h)), e = S.pr === 0 && q[2] && WESTT.includes(q[2].h) ? q.findIndex(z => !WESTT.includes(z.h)) : -1; if (e >= 0) [q[2], q[e]] = [q[e], q[2]]; q.forEach((z, i) => { z.k = ['', POT[S.pr][Math.min(i, POT[S.pr].length - 1)]]; }); } return x.k ? x.k[1] : null; }
  if (x.w === 18 && !x.s && S.week < 18) return null; if (!x.k || x.k[0] !== x.s || x.s === 'XM' && S.year === START && !x.k[2]) { G.kicks(x.w); if (x.s === 'XM') x.k[2] = 1; } return x.k[1];
};
G.kickT = (x, day) => { const k = G.kick(x); if (k === null) return ''; const d = Math.floor(k / 1440), m = k - d * 1440, h = Math.floor(m / 60); return `${day ? ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'][(d + 14) % 7] + ' ' : ''}${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
G.calendar = ms => {
  const T = Object.keys(S.T), ix = {}; T.forEach((t, i) => { ix[t] = i; }); const g = ms.map(m => ({ a: ix[m[0]], h: ix[m[1]], d: m[2], w: 0 })), at = T.map(() => Array(19).fill(null)), put = (x, w) => { x.w = w; at[x.a][w] = at[x.h][w] = x; }, cut = x => { at[x.a][x.w] = at[x.h][x.w] = null; x.w = 0; };
  for (const x of g) x.r = x.d ? g.find(z => z.a === x.h && z.h === x.a) : null;
  const done = new Set(); for (const t of T) { const k = S.T[t].conf + S.T[t].div; if (done.has(k)) continue; done.add(k); const d = G.shuffle(T.filter(q => S.T[q].conf + S.T[q].div === k)); for (const z of [0, 2]) put(g.find(x => x.a === ix[d[z]] && x.h === ix[d[z + 1]]), 18); }
  const chain = (t, i, j) => { const o = [], q = [t], seen = new Set(q); while (q.length) { const u = q.pop(); for (const w of [i, j]) { const x = at[u][w]; if (x && !o.includes(x)) { o.push(x); const v = x.a === u ? x.h : x.a; if (!seen.has(v)) { seen.add(v); q.push(v); } } } } return [o, seen]; };
  const swap = (o, i, j) => { const n = o.map(x => x.w === i ? j : i); for (const x of o) cut(x); o.forEach((x, k) => put(x, n[k])); };
  const free = t => { const o = []; for (let w = 1; w < 18; w++) if (!at[t][w]) o.push(w); return o; };
  const q = G.shuffle(g.filter(x => !x.w)); let guard = 0; while (q.length && guard++ < 60000) {
    const x = q.pop(), fa = free(x.a), fh = free(x.h), c = fa.filter(w => fh.includes(w)); if (c.length) { put(x, G.pick(c)); continue; }
    let ok = 0; if (fa.length && fh.length) for (let k = 0; k < 6 && !ok; k++) { const i = G.pick(fa), j = G.pick(fh), [o, seen] = chain(x.h, i, j); if (!seen.has(x.a)) { swap(o, i, j); put(x, i); ok = 1; } }
    if (!ok) { const w = G.ri(1, 17), p = [at[x.a][w], at[x.h][w]]; for (const z of new Set(p)) if (z) { cut(z); q.unshift(z); } put(x, w); }
  }
  if (q.length) return null;
  const tw = G.thxW(S.year), CH = S.champs && S.champs.length ? ix[S.champs[S.champs.length - 1][1]] : -1, PR = { [ix.NYG]: ix.NYJ, [ix.NYJ]: ix.NYG, [ix.LA]: ix.LAC, [ix.LAC]: ix.LA };   // two pairs share a stadium
  const DET = ix.DET, DAL = ix.DAL, JAX = ix.JAX, tc = t => { const r = at[t]; let c = 0, run = 0, last = -1; for (let w = 1; w <= 18; w++) { const x = r[w]; if (!x) { if (w < 5 || w > 14) c += 400; continue; } const h = x.h === t ? 1 : 0; if (h === last) { run++; if (run === 3) c += h ? 5 : 14; if (run === 4) c += 60; } else { run = 1; last = h; } if (x.r && x.a === t) { const d = Math.abs(x.w - x.r.w); c += d < 2 ? 200 : d < 3 ? 24 : d < 4 ? 14 : 0; } if (w === tw && (t === DET || t === DAL) && !h) c += 150; if (PR[t] !== undefined && h && at[PR[t]][w] && at[PR[t]][w].h === PR[t]) c += 22; } if ((t === DET || t === DAL) && !r[tw]) c += 150; if (t === CH && !(r[1] && r[1].h === t)) c += 150; if (t === JAX) c += (r[5] && r[5].a === t ? 0 : 150) + (r[6] && r[6].h === t ? 0 : 150) + (r[7] ? 40 : 0) + [r[5], r[6]].reduce((q, x) => q + (x && x.d ? 40 : 0), 0); return c; };
  const bye = Array(19).fill(0); for (const r of at) for (let w = 1; w < 18; w++) if (!r[w]) bye[w]++; const bc = n => n > 6 ? (n - 6) * 60 : 0; const cost = T.map((t, i) => tc(i)); let tot = cost.reduce((a, b) => a + b, 0) + bye.reduce((a, b) => a + bc(b), 0);
  const N = 26000; for (let k = 0; k < N && tot > 0; k++) {
    const hot = 30 * (1 - k / N) ** 2 + .3; let t = G.ri(0, 31); if (k % 3) for (let z = 0; z < 6 && !cost[t]; z++) t = G.ri(0, 31); const i = G.ri(1, 17); let j = G.ri(1, 16); if (j >= i) j++;
    const [o, seen] = chain(t, i, j); if (!o.length) continue; const ts = new Set(seen); for (const x of o) if (x.r) { ts.add(x.a); ts.add(x.h); } for (const u of [...ts]) if (PR[u] !== undefined) ts.add(PR[u]); const b0 = bc(bye[i]) + bc(bye[j]); let di = 0; for (const u of seen) di += (at[u][i] ? 1 : 0) - (at[u][j] ? 1 : 0);
    swap(o, i, j); let d = bc(bye[i] + di) + bc(bye[j] - di) - b0; const nc = []; for (const u of ts) { const c = tc(u); nc.push([u, c]); d += c - cost[u]; }
    if (d <= 0 || G.r() < Math.exp(-d / hot)) { for (const [u, c] of nc) cost[u] = c; bye[i] += di; bye[j] -= di; tot += d; } else swap(o, i, j);
  }
  return { g: g.map(x => ({ w: x.w, a: T[x.a], h: T[x.h], s: '' })), tot };
};
// International games: ten a year from 2027. Contracts through 2030 are real (Berlin in odd years, Munich in even ones, three Rio games in five years, Mexico City); later years repeat the pattern.
const ABROAD = { Melbourne: ['Melbourne Cricket Ground', 1], Rio: ['Maracanã Stadium', 1, 'Rio de Janeiro'], 'Sao Paulo': ['Corinthians Arena', 1, 'São Paulo'], Tottenham: ['Tottenham Hotspur Stadium', 1, 'London'], Wembley: ['Wembley Stadium', 1, 'London'], Paris: ['Stade de France', 1], Dublin: ['Croke Park', 1], Madrid: ['Bernabéu Stadium', 0], Munich: ['Allianz Arena', 1], Berlin: ['Olympic Stadium', 1], Mexico: ['Estadio Banorte', 1, 'Mexico City'] };
G.abroad = y => y <= START ? [[1, 'Melbourne'], [3, 'Rio'], [4, 'Tottenham'], [5, 'Tottenham'], [6, 'Wembley'], [7, 'Paris'], [9, 'Madrid'], [10, 'Munich'], [11, 'Mexico']] : [[1, 'Melbourne'], [3, y % 2 ? 'Sao Paulo' : 'Rio'], [4, 'Tottenham'], [5, 'Tottenham'], [6, 'Wembley'], [7, 'Paris'], [8, 'Dublin'], [9, 'Madrid'], [10, y % 2 ? 'Berlin' : 'Munich'], [11, 'Mexico']];
// Super Bowl sites by season. Announced through the 2029 season (as of May 2026); after that, a rotation of recent hosts. [stadium, open air, city]
const SBS = { 2026: ['SoFi Stadium', 0, 'Los Angeles'], 2027: ['Mercedes-Benz Stadium', 0, 'Atlanta'], 2028: ['Allegiant Stadium', 0, 'Las Vegas'], 2029: ['Nissan Stadium', 0, 'Nashville'] }, SBR = [['Caesars Superdome', 0, 'New Orleans'], ['State Farm Stadium', 0, 'Arizona'], ['Hard Rock Stadium', 1, 'Miami'], ['SoFi Stadium', 0, 'Los Angeles'], ['Mercedes-Benz Stadium', 0, 'Atlanta'], ['Allegiant Stadium', 0, 'Las Vegas']];
G.sbName = (y = S.year) => { let n = y - 1965, o = ''; for (const [v, r] of [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { o += r; n -= v; } return 'Super Bowl ' + o; };
G.site = g => { if (g && g.c === 'SB') { const y = g.y || S.year, v = SBS[y] || SBR[(y - 2030 + SBR.length * 9) % SBR.length]; return { city: v[2], st: v[0], open: v[1], sb: 1 }; } if (!g || g.s !== 'INT') return null; const c = g.c || (G.abroad(START).find(z => z[0] === g.w) || [])[1], v = ABROAD[c]; return v ? { city: v[2] || c, st: v[0], open: v[1] } : { city: 'London', st: 'Wembley Stadium', open: 1 }; };
// New covered stadiums, by first season there (as planned in late 2026). The Bears had not settled on a site, so they stay put.
const HOMES = { TEN: [2027, 'Nissan Stadium', 'dome'], CLE: [2029, 'Huntington Bank Field', 'dome'], WAS: [2030, 'Commanders Stadium', 'dome'], KC: [2031, 'Chiefs Stadium', 'dome'], DEN: [2031, 'Broncos Stadium', 'retractable'] };
G.homes = () => { if (S.hmy === S.year) return; S.hmy = S.year; for (const t in HOMES) { const [y, n, r] = HOMES[t]; if (S.year >= y && S.T[t]) Object.assign(S.T[t], { stadium: n, roof: r, cold: 0 }); } };
G.stad = t => t === 'JAX' && S.year === 2027 ? 'Camping World Stadium, Orlando' : S.T[t].stadium || '';     // Jacksonville's stadium is being rebuilt
// Prime time and international games: the same number each week as the real 2026 schedule, better teams on more often.
G.slots = (sc, y) => {
  const pt = {}, tn = {}, it = {}, wk = (t, w) => sc.find(x => x.w === w && (x.a === t || x.h === t)), nine = afcNine(y) ? 'AFC' : 'NFC', q = t => 5 - S.T[t].pl + (16 - ((S.pw || {})[t] || 16)) / 10; for (const t in S.T) pt[t] = tn[t] = it[t] = 0;
  const tw = G.thxW(y), xm = G.xmas(y), need = {}; for (let w = 1; w < 18; w++) { need['SNF' + w] = need['MNF' + w] = 1; if (w > 1 && w !== tw) need['TNF' + w] = 1; } const xs = { 4: 'TNF', 0: 'SNF', 1: 'MNF' }[xm.d]; if (xs) delete need[xs + xm.w];
  const run = (s, f) => { for (const w of G.shuffle([...Array(18)].map((_, i) => i + 1))) for (let k = need[s + w] || 0; k > 0; k--) { let b = null, bs = -1e9; for (const x of sc) { if (x.w !== w || x.s) continue; const v = f(x, w) + G.r() * 3; if (v > bs) { bs = v; b = x; } } b.s = s; for (const t of [b.a, b.h]) { pt[t]++; if (s === 'TNF') tn[t]++; } } };
  const sh = { NYG: 'NYJ', NYJ: 'NYG', LA: 'LAC', LAC: 'LA' }, both = x => sh[x.h] && sc.some(z => z.w === x.w && z.h === sh[x.h] && !z.s) ? 25 : 0, thx = x => both(x), big = x => q(x.a) + q(x.h) + (G.isRival(x.a, x.h) ? 1 : 0) - 1.1 * (pt[x.a] + pt[x.h]) - 30 * ((pt[x.a] > 5) + (pt[x.h] > 5));
  // the special dates first
  const one = (s, w, n, f) => { for (; n > 0; n--) { let b = null, bs = -1e9; for (const x of sc) { if (x.w !== w || x.s) continue; const v = f(x) + both(x) + G.r() * 2; if (v > bs) { bs = v; b = x; } } if (!b || bs < -1e6) return; b.s = s; pt[b.a]++; pt[b.h]++; } };
  const ch = S.champs && S.champs.length ? S.champs[S.champs.length - 1][1] : ''; one('KO', 1, 1, x => x.h === ch ? 99 : -1e7); one('TG', tw, 2, x => ['DET', 'DAL'].includes(x.h) ? 99 : -1e7); one('TG', tw, 1, x => big(x) * 1.3); one('BF', tw, 1, big); one('TE', tw, 1, big); one('XM', xm.w, xm.n, x => big(x) * 1.3 - ((xm.d === 2 || xm.d === 3) && [x.a, x.h].some(t => (wk(t, xm.w + 1) || {}).s) ? 9 : 0)); one('SAT', 17, 2, big);
  // overseas: the Jaguars twice in London, everyone else hosts about once every four years, starting with whoever has waited longest
  const io = S.intl = S.intl || DATA.league.schedule.filter(g => g[3] === 'INT').reduce((o, g) => (o[g[2]] = START, o), {});
  for (const [w, city] of G.abroad(y)) { let b = null, bs = -1e9; for (const x of sc) { if (x.w !== w || x.s) continue; const jx = x.a === 'JAX' || x.h === 'JAX', v = G.r() * 2 + (w === 5 || w === 6 ? jx ? 99 : 0 : jx ? -99 : 0) + (S.T[x.h].conf === nine ? 8 : 0) + Math.min(6, y - (io[x.h] || START - 2)) * 2 - 14 * (it[x.a] + it[x.h]) - (S.T[x.a].div === S.T[x.h].div && S.T[x.a].conf === S.T[x.h].conf ? 5 : 0); if (v > bs) { bs = v; b = x; } } b.s = 'INT'; b.c = city; it[b.a]++; it[b.h]++; io[b.h] = y; }
  run('TNF', (x, w) => thx(x, w) - 5 * (tn[x.a] + tn[x.h]) - 20 * ((tn[x.a] > 1) + (tn[x.h] > 1)) - (it[x.a] + it[x.h] && [x.a, x.h].some(t => (wk(t, w - 1) || {}).s === 'INT') ? 30 : 0) + big(x) * .4);
  run('SNF', (x, w) => thx(x, w) + big(x) * 1.3); run('MNF', (x, w) => thx(x, w) + big(x) - ([x.a, x.h].some(t => EARLY.includes((wk(t, w + 1) || {}).s) || (wk(t, w + 1) || {}).s === 'XM' && xm.d > 1) ? 60 : 0));
  for (const x of sc) if (!x.s && x.w < 18 && sh[x.h] && x.h < sh[x.h] && sc.some(z => z.w === x.w && z.h === sh[x.h] && !z.s)) { const z = sc.find(q => q.w === x.w && q.s === 'SNF'); if (z) { z.s = ''; x.s = 'SNF'; } }   // two games in one stadium the same afternoon: one moves to Sunday night
};
// Saves from before the special dates existed: label this year's games
G.fixSched = () => { S.yx = S.year + .5; if (S.year !== START || !S.sched) return; for (const g of DATA.league.schedule) if (g[3] === 'SAT') { const x = S.sched.find(z => z.w === g[0] && z.a === g[1] && z.h === g[2]); if (x && !x.s && !x.done) x.s = 'SAT'; } for (const g of DATA.league.schedule) if (g[3] && !['INT', 'SNF', 'MNF'].includes(g[3])) { const x = S.sched.find(z => z.w === g[0] && z.a === g[1] && z.h === g[2]); if (x) x.s = g[3]; } };
// Flex scheduling, by the league's rules: Sunday night twice in weeks 5 to 10 and any week from 11, Monday night from week 12, Thursday night twice from week 13. Only Sunday afternoon games move in.
// The league rarely does it (26 Sunday night games from 2006 to 2020), so the scheduled game has to be bad and the replacement much better.
const SHARE = { NYG: 'NYJ', NYJ: 'NYG', LA: 'LAC', LAC: 'LA' };
G.clash = x => !!SHARE[x.h] && S.sched.some(z => z.w === x.w && z.h === SHARE[x.h] && !z.s);
G.draw = x => sum([x.a, x.h], t => G.pct(S.T[t]) + (17 - ((S.pw || {})[t] || 16)) / 50) + (G.isRival(x.a, x.h) ? .08 : 0);
G.flexTV = () => {
  const w = S.week, F = S.fxn = S.fxn && S.fxn.y === S.year ? S.fxn : { y: S.year, e: 0, t: 0, n: 0 }, wk = (t, k) => S.sched.find(z => z.w === k && (z.a === t || z.h === t)) || {};
  if (F.n === undefined) F.n = F.e + F.t; const go = (s, k, ok) => { const cur = S.sched.find(z => z.w === k && z.s === s); if (!cur || cur.done || !ok || G.clash(cur)) return 0; const l = S.sched.filter(z => z.w === k && !z.s && !(s === 'MNF' && [z.a, z.h].some(t => EARLY.includes(wk(t, k + 1).s))) && !(s === 'TNF' && [z.a, z.h].some(t => wk(t, k - 1).s === 'MNF' || S.sched.filter(q => q.s === 'TNF' && (q.a === t || q.h === t)).length > 1))).sort((a, b) => G.draw(b) - G.draw(a)), b = l[0]; if (!b || F.n >= 4 || G.draw(cur) > 1.05 || G.draw(b) < G.draw(cur) + ({ SNF: .85, MNF: 1, TNF: 1.5 }[s]) + (k <= 10 ? .25 : 0)) return 0; cur.s = ''; b.s = s; F.n = (F.n || 0) + 1; G.news(`Week ${k} change: ${S.T[b.a].nick} at ${S.T[b.h].nick} moves to ${SLOTN[s]}. ${S.T[cur.a].nick} at ${S.T[cur.h].nick} moves to Sunday afternoon.`, 'Schedule'); return 1; };
  if (w + 2 >= 5 && w + 2 <= 13) F.e += go('SNF', w + 2, w + 2 > 10 || F.e < 2) && w + 2 <= 10 ? 1 : 0; if (w + 1 >= 14 && w + 1 <= 17) go('SNF', w + 1, 1); if (w + 2 >= 12 && w + 2 <= 17) go('MNF', w + 2, 1); if (w + 3 >= 13 && w + 3 <= 17) F.t += go('TNF', w + 3, F.t < 2);
};
// Week 18 is set once week 17 is over: the biggest game on Sunday night, the next three on Saturday
G.wk18 = () => {
  const cl = S.cl || {}, out = t => cl[t] === 'e', v = x => { const l = [x.a, x.h], d = Math.abs(G.pct(S.T[x.a]) - G.pct(S.T[x.h])); const top = Object.keys(S.T).filter(t => S.T[t].conf === S.T[x.a].conf && S.T[t].div === S.T[x.a].div).sort(G.cmp).slice(0, 2); return G.draw(x) + (top.includes(x.a) && top.includes(x.h) && d < .07 ? 1.2 : 0) + sum(l, t => out(t) ? -.7 : cl[t] ? 0 : .5); };
  const l = S.sched.filter(x => x.w === 18 && !x.done).sort((a, b) => v(b) - v(a)); for (const x of l) x.s = ''; if (l[0]) l[0].s = 'SNF'; for (const x of l.slice(1, 4)) x.s = 'SAT'; { const c = l.find(x => !x.s && G.clash(x)); if (c && l[3]) { l[3].s = ''; c.s = 'SAT'; } } if (l[0]) G.news(`Week 18 is set. ${S.T[l[0].a].nick} at ${S.T[l[0].h].nick} closes the season on Sunday night.`, 'Schedule', 1);
};
G.makeSchedule = () => {
  if (S.year === START) { S.sched = DATA.league.schedule.map(g => ({ w: g[0], a: g[1], h: g[2], s: g[3] || '' })); return; }
  const ms = G.matchups(S.year); let best = null; for (let i = 0; i < 6; i++) { const c = G.calendar(ms); if (c && (!best || c.tot < best.tot)) best = c; if (best && best.tot < 150) break; }
  const o = { TNF: 0, INT: 1, '': 2, SNF: 3, MNF: 4 }; G.slots(best.g, S.year); S.sched = best.g.sort((a, b) => a.w - b.w || o[a.s] - o[b.s]);
};
G.gameOf = (t, w = S.week) => S.sched.find(g => g.w === w && (g.a === t || g.h === t));
G.isRival = (a, b) => (S.T[a].rivals || []).includes(b) || (S.T[a].conf === S.T[b].conf && S.T[a].div === S.T[b].div);

// ---------- standings ----------
G.pct = T => { const g = T.w + T.l + T.t2; return g ? (T.w + T.t2 / 2) / g : 0; };
G.cmp = (a, b) => { const A = S.T[a], B = S.T[b]; return G.pct(B) - G.pct(A) || (A.conf === B.conf && A.div === B.div ? (B.dw - B.dl) - (A.dw - A.dl) : 0) || (B.cw - B.cl) - (A.cw - A.cl) || (B.pf - B.pa) - (A.pf - A.pa) || (a < b ? -1 : 1); };
// NFL tiebreakers. Division: head to head, division record, common games, conference record, strength of victory, strength of schedule, points.
// Wild card: best team from each division first, then head to head (a sweep when three or more), conference record, common games (at least four), then the same.
G.tbl = (extra = []) => {
  const o = {}; for (const t in S.T) o[t] = { g: [], w: 0, n: 0, d: 0 }; const add = (a, h, as, hs) => { const r = as > hs ? 1 : as < hs ? 0 : .5; o[a].g.push([h, r]); o[h].g.push([a, 1 - r]); o[a].w += r; o[h].w += 1 - r; o[a].n++; o[h].n++; o[a].d += as - hs; o[h].d += hs - as; };
  for (const g of S.sched) if (g.done) add(g.a, g.h, g.as, g.hs); for (const [g, r] of extra) add(g.a, g.h, r, 1 - r); return o;
};
const pctOf = l => l.length ? sum(l, x => x[1]) / l.length : 0;
G.tieBest = (grp, div, B, amb) => {                              // the one team that wins this tie
  if (!div) { const by = {}; for (const t of grp) { const k = S.T[t].conf + S.T[t].div; (by[k] = by[k] || []).push(t); } const ks = Object.values(by); if (ks.length === 1) return G.tieBest(grp, true, B, amb); if (ks.some(l => l.length > 1)) return G.tieBest(ks.map(l => l.length > 1 ? G.tieBest(l, true, B, amb) : l[0]), false, B, amb); }
  if (grp.length === 1) return grp[0]; const same = (t, f) => pctOf(B[t].g.filter(x => f(S.T[x[0]], x[0]))), P = t => B[t].n ? B[t].w / B[t].n : 0;
  const h2h = () => { if (div || grp.length === 2) { const v = grp.map(t => B[t].g.filter(x => grp.includes(x[0]))); return v.every(l => l.length) ? v.map(pctOf) : null; } const v = grp.map(t => { const l = B[t].g.filter(x => grp.includes(x[0])), all = grp.every(o => o === t || l.some(x => x[0] === o)); return all && l.every(x => x[1] === 1) ? 1 : all && l.every(x => x[1] === 0) ? -1 : 0; }); return v.includes(1) || v.includes(-1) ? v : null; };
  const common = min => { const c = [...new Set(B[grp[0]].g.map(x => x[0]))].filter(o => grp.every(t => B[t].g.some(x => x[0] === o))); const v = grp.map(t => B[t].g.filter(x => c.includes(x[0]))); return v.every(l => l.length >= min) ? v.map(pctOf) : null; };
  const conf = () => grp.map(t => same(t, T => T.conf === S.T[t].conf)), dv = () => grp.map(t => same(t, T => T.conf === S.T[t].conf && T.div === S.T[t].div)), sov = () => grp.map(t => { const l = B[t].g.filter(x => x[1] === 1); return l.length ? sum(l, x => P(x[0])) / l.length : 0; }), sos = () => grp.map(t => B[t].g.length ? sum(B[t].g, x => P(x[0])) / B[t].g.length : 0);
  const steps = div ? [h2h, dv, () => common(1), conf, sov, sos, () => grp.map(t => B[t].d)] : [h2h, conf, () => common(4), sov, sos, () => grp.map(t => B[t].d)], soft = steps.length - 3;
  for (let k = 0; k < steps.length; k++) { if (k === soft && amb) amb.push(grp); const v = steps[k](); if (!v) continue; const m = Math.max(...v), top = grp.filter((t, i) => v[i] > m - 1e-9); if (top.length < grp.length) return top.length === 1 ? top[0] : G.tieBest(top, div, B, amb); }
  return grp.slice().sort()[0];
};
G.rank = (l, div, B = G.tbl(), amb) => { const P = t => B[t].n ? B[t].w / B[t].n : 0, rest = l.slice(), out = []; while (rest.length) { const m = Math.max(...rest.map(P)), g = rest.filter(t => P(t) > m - 1e-9), b = g.length > 1 ? G.tieBest(g, div, B, amb) : g[0]; out.push(b); rest.splice(rest.indexOf(b), 1); } return out; };
G.divs = B => { const o = {}; B = B || G.tbl(); for (const c of ['AFC', 'NFC']) for (const d of ['East', 'North', 'South', 'West']) o[c + ' ' + d] = G.rank(Object.keys(S.T).filter(t => S.T[t].conf === c && S.T[t].div === d), true, B); return o; };
G.confRank = (c, B = G.tbl(), amb) => { const w = [], r = []; for (const d of ['East', 'North', 'South', 'West']) { const l = G.rank(Object.keys(S.T).filter(t => S.T[t].conf === c && S.T[t].div === d), true, B, amb); w.push(l[0]); r.push(...l.slice(1)); } return G.rank(w, false, B, amb).concat(G.rank(r, false, B, amb)); };
G.seeds = c => G.confRank(c).slice(0, 7);
// ---------- clinched and eliminated ----------
// z top seed, y division, x playoff spot, e eliminated. Only given when no combination of the games left can change it.
G.clinch = () => {
  const left = S.sched.filter(g => !g.done), key = S.year + '|' + left.length + '|' + S.phase; if (G._cl && G._cl.k === key && G._cl.s === S.sched) return G._cl.o; const o = {}, off = ['pre', 'fa', 'scout', 'draft', 'camp'].includes(S.phase); if (!off) for (const c of ['AFC', 'NFC']) Object.assign(o, G.clConf(c));
  G._cl = { k: key, s: S.sched, o }; return o;
};
// the same for one conference, as if the games in fx ([game, 1 if the road team wins]) were already over
G.clConf = (c, fx = []) => {
  const o = {}, left = S.sched.filter(g => !g.done && !fx.some(x => x[0] === g)); {
    const ts = Object.keys(S.T).filter(t => S.T[t].conf === c), gl = left.filter(g => ts.includes(g.a) || ts.includes(g.h)), cnt = {}; for (const t of ts) cnt[t] = gl.filter(g => g.a === t || g.h === t).length;
    const B = G.tbl(fx), lo = {}, hi = {}, D = {}; for (const t of ts) { lo[t] = B[t].w; hi[t] = B[t].w + cnt[t]; (D[S.T[t].div] = D[S.T[t].div] || []).push(t); }
    const h2h = (a, b) => !gl.some(g => g.a === a && g.h === b || g.a === b && g.h === a) && B[a].g.some(x => x[0] === b) && pctOf(B[a].g.filter(x => x[0] === b)) > .5, over = (a, l) => { const c = l.filter(b => b !== a && hi[b] >= lo[a]); return !c.length || c.length === 1 && hi[c[0]] === lo[a] && h2h(a, c[0]); };   // a finishes ahead of everyone in l: more wins, or one possible tie already won head to head
    const spots = (a, f) => sum(Object.values(D), l => Math.max(0, l.filter(b => b !== a && f(b)).length - 1));
    for (const a of ts) { const mine = D[S.T[a].div], dv = over(a, mine); o[a] = dv && over(a, ts) ? 'z' : dv ? 'y' : spots(a, b => hi[b] >= lo[a]) <= 2 ? 'x' : mine.some(b => lo[b] > hi[a]) && spots(a, b => lo[b] > hi[a]) >= 3 ? 'e' : ''; }
    if (ts.every(t => cnt[t] <= 1)) {                               // one game or fewer each: try every combination
      const see = {}; for (const t of ts) see[t] = [99, -1]; for (let m = 0; m < 1 << gl.length; m++) {
        const amb = [], l = G.confRank(c, G.tbl(fx.concat(gl.map((g, i) => [g, m >> i & 1]))), gl.length ? amb : null), at = {}; l.forEach((t, i) => { at[t] = [i, i]; });
        for (const g of amb) { const p = g.map(t => l.indexOf(t)), a = Math.min(...p), b = Math.max(...p); for (const t of g) { at[t][0] = Math.min(at[t][0], a); at[t][1] = Math.max(at[t][1], b); } }       // a tie that comes down to strength of schedule or points could still go either way
        for (const t of ts) { see[t][0] = Math.min(see[t][0], at[t][0]); see[t][1] = Math.max(see[t][1], at[t][1]); } }
      for (const t of ts) { const [a, b] = see[t], v = b === 0 ? 'z' : b <= 3 ? 'y' : b <= 6 ? 'x' : a >= 7 ? 'e' : '', r = { '': 0, e: 0, x: 1, y: 2, z: 3 }; if (!o[t] || r[v] > r[o[t]]) o[t] = v || o[t]; }
    }
  }
  return o;
};
// final week: the order of a conference for every way the games left can fall
G.finW = (c, left) => { const gl = left.filter(g => S.T[g.a].conf === c || S.T[g.h].conf === c), l = []; for (let m = 0; m < 1 << gl.length; m++) { const amb = []; l.push([G.confRank(c, G.tbl(gl.map((g, i) => [g, m >> i & 1])), amb), amb]); } return { gl, l }; };
// who has nothing left to play for, worked out once before the week's games: { team: its seed when nothing can change it, or -1 when it is out }
G.locks = () => {
  const k = S.year * 100 + S.week; if (S.lk && S.lk.k === k) return S.lk.l; const l = {}, cl = S.phase === 'week' && S.week >= 10 ? G.clinch() : {}; for (const t in cl) { if (cl[t] === 'e') l[t] = -1; else if (cl[t] === 'z') l[t] = 1; }
  if (S.phase === 'week' && S.week === 18) { const left = S.sched.filter(g => !g.done); for (const c of ['AFC', 'NFC']) { const lo = {}, hi = {}; for (const [r, amb] of G.finW(c, left).l) { const pos = {}; r.forEach((t, i) => { pos[t] = i; }); r.forEach((t, i) => { let a = i, b = i; for (const g of amb) if (g.includes(t)) for (const x of g) { a = Math.min(a, pos[x]); b = Math.max(b, pos[x]); } lo[t] = Math.min(lo[t] ?? 99, a); hi[t] = Math.max(hi[t] ?? -1, b); }); } for (const t in lo) if (!l[t] && lo[t] === hi[t] && hi[t] < 7) l[t] = lo[t] + 1; } }
  S.lk = { k, l }; return l;
};
// What team t can settle this week. For each thing at stake (z, y, x or e) the shortest ways it happens for certain: { me: 1 win, 0 loss, null either way, l: [[game, 1 if the road team wins]] }
G.stakes = t => {
  if (S.phase !== 'week' || S.week < 10) return []; const c = S.T[t].conf, left = S.sched.filter(g => !g.done), key = [S.year, S.week, left.length, t].join('|'); G._sk = G._sk && G._sk.s === S.sched && G._sk.n === left.length ? G._sk : { s: S.sched, n: left.length }; if (G._sk[key]) return G._sk[key];
  const R = { '': 0, e: 0, x: 1, y: 2, z: 3 }, cur = G.clinch()[t], out = [], mine = left.find(g => g.w === S.week && (g.a === t || g.h === t)), inC = b => S.T[b].conf === c, wk = left.filter(g => g.w === S.week && g !== mine && (inC(g.a) || inC(g.h))), last = left.every(g => g.w === S.week); if (cur === 'e' || cur === 'z') return G._sk[key] = out;
  const my = v => mine ? [[mine, (mine.a === t ? 1 : 0) === v ? 1 : 0]] : [], goals = ['z', 'y', 'x'].filter(k => R[k] > R[cur]).concat(cur ? [] : ['e']), hit = (k, s) => k === 'e' ? s === 'e' : R[s] >= R[k];
  let all = null; if (last) {                                     // final week: every way the games can fall, once
    const mk = 'm' + c; if (!G._sk[mk]) G._sk[mk] = G.finW(c, left);
    all = { gl: G._sk[mk].gl, r: [] }; for (const [l, amb] of G._sk[mk].l) { const i = l.indexOf(t); let a = i, b = i; for (const g of amb) if (g.includes(t)) { const p = g.map(x => l.indexOf(x)); a = Math.min(a, ...p); b = Math.max(b, ...p); } all.r.push(a >= 7 ? 'e' : b === 0 ? 'z' : b <= 3 ? 'y' : b <= 6 ? 'x' : ''); }
  }
  const B = G.tbl(), cnt = b => left.filter(g => g.a === b || g.h === b).length, w = B[t].w, n = cnt(t), memo = {};
  const test = (k, fx) => { if (all) { const f = fx.map(([g, v]) => [all.gl.indexOf(g), v]); return all.r.every((s, m) => f.some(([i, v]) => (m >> i & 1) !== v) || hit(k, s)); } const id = fx.map(([g, v]) => S.sched.indexOf(g) + ':' + v).sort().join(); return hit(k, memo[id] === undefined ? memo[id] = G.clConf(c, fx)[t] : memo[id]); };
  for (const k of goals) {
    const lit = []; for (const g of wk) for (const v of [0, 1]) { const win = v ? g.a : g.h, los = v ? g.h : g.a; if (last) { lit.push([g, v]); continue; }
      if (k === 'e') { if (inC(win) && B[win].w + 1 >= w + n - 1 && B[win].w <= w + n) lit.push([g, v]); } else if (inC(los) && (k !== 'y' || S.T[los].div === S.T[t].div) && B[los].w + cnt(los) >= w && B[los].w + cnt(los) - 1 <= w + 1) lit.push([g, v]); }
    const good = k === 'e' ? 0 : 1, found = [], sub = (a, b) => (a.me === null || a.me === b.me) && a.l.every(x => b.l.includes(x)), bases = mine ? [null, good] : [null], mx = last ? wk.length : 3;
    const top = (me, l) => (me === null ? [] : my(me)).concat(l);
    for (let sz = 0; sz <= mx && found.length < 12; sz++) for (const me of bases) { const go = (i, l) => { if (l.length === sz) { const q = { me, l }; if (!found.some(f => sub(f, q)) && test(k, top(me, l))) found.push(q); return; } for (let j = i; j < lit.length; j++) { if (l.some(x => x[0] === lit[j][0]) || lit.length - j < sz - l.length) continue; go(j + 1, l.concat([lit[j]])); } }; go(0, []); }
    if (found.length) out.push({ k, l: found.sort((a, b) => a.l.length + (a.me === null ? .5 : 0) - b.l.length - (b.me === null ? .5 : 0)) });
  }
  // the bigger prize covers the smaller one when both come the same way
  const id = q => q.l.map(f => f.me + f.l.map(x => S.sched.indexOf(x[0]) + ':' + x[1]).sort().join()).sort().join('/'); return G._sk[key] = out.filter((q, i) => q.k === 'e' || !out.some((z, j) => j < i && z.k !== 'e' && id(z) === id(q)));
};
G.clNews = was => { const now = G.clinch(), r = { '': 0, e: 0, x: 1, y: 2, z: 3 }; for (const t in now) { const a = now[t], b = was[t] || ''; if (a === b || !a) continue; if (a === 'e') { if (t === G.ut()) G.news(`The ${S.T[t].nick} are out of the playoff race.`, 'Your team', 1); } else if (r[a] > r[b]) G.news(`The ${S.T[t].nick} clinch ${a === 'z' ? `the ${S.T[t].conf} top seed and a bye` : a === 'y' ? `the ${S.T[t].conf} ${S.T[t].div}` : 'a playoff spot'}.`, 'Playoff race', t === G.ut() ? 1 : 0); } };
G.powerUpdate = () => { S.pw = {}; const l = Object.keys(S.T).map(t => { const T = S.T[t], g = T.w + T.l + T.t2, x = G.str(t); return { t, v: x.ovr + (g ? (T.pf - T.pa) / g * .22 * Math.min(1, g / 9) : 0) }; }).sort((a, b) => b.v - a.v); l.forEach((x, i) => { S.pw[x.t] = i + 1; S.T[x.t].pv = x.v; }); return l; };

// ---------- pick and player trade value (1.01 = 1000 points) ----------
G.chart = n => 1000 * (.75 * Math.exp(-.045 * (n - 1)) + .25 * Math.exp(-.0112 * (n - 1)));
G.pickN = pk => { if (pk.n) return pk.n; const yrs = pk.y - G.draftY(), f = [.82, .42, .2, .1][yrs] ?? .1, r = 33 - ((S.pw && S.pw[pk.o]) || 16); return (pk.r - 1) * 32 + 16.5 + (pk.c ? 18 : (r - 16.5) * f); };
G.pickV = (pk, dir) => { const yrs = pk.y - G.draftY(); let v = G.chart(G.pickN(pk)) * Math.pow(dir === 'tank' ? .9 : dir === 'rebuild' ? .87 : dir === 'contend' ? .72 : .8, yrs); v *= { contend: .9, push: .96, middle: 1, rebuild: 1.1, tank: 1.16 }[dir] || 1; const c = G.cx && G.cx[pk.id]; return c ? v * (c.up ? 1 - c.p : c.p) + (c.up ? G.pickV(G.asset(c.up), dir) * c.p : 0) : v; };
G.pickName = pk => pk.n ? `${pk.y} round ${pk.r}, pick ${pk.n}` : `${pk.y} round ${pk.r}${pk.o !== pk.t ? ` (${S.T[pk.o].nick})` : ''}${pk.c ? ' comp' : ''}`;
G.picksOf = t => S.picks.filter(k => k.t === t && k.y <= G.draftY() + 2 && !k.used && !k.lk).sort((a, b) => a.y - b.y || a.r - b.r);
G.proj = (p, i) => { const a = G.age(p), pk = PEAK[p.pos]; let o = p.ovr; for (let k = 0; k < i; k++) o += a + k < 27 ? Math.max(0, p.pot - o) * .3 : a + k >= pk ? -(p.pos === 'RB' ? 2.4 : 1.3) : 0; return o; };
// out for the rest of this season, and the share of next season he is set to miss
G.outYr = p => (p.inj > 0 || !!p.ir) && ['pre', 'week', 'playoffs'].includes(S.phase) && !!G.backAt(p).over;
G.missNx = p => { if (!(p.inj > 0)) return 0; const n = G.backAt(p).nx || 0; return clamp((n - 1) / 18, 0, 1); };
G.pv = (p, t) => {                                               // value of a player to team t (null = neutral)
  const y0 = G.capY(), dir = t ? S.T[t].dir || 'middle' : 'middle', inS = S.phase === 'week', w0 = inS ? clamp((19 - S.week) / 18, .05, 1) : 1, end = p.con ? Math.max(p.con.end, y0) : y0; let v = 0; const a = G.age(p);
  const left = 19 - S.week, live = ['pre', 'week', 'playoffs'].includes(S.phase), avail = !live ? 1 - G.missNx(p) : G.outYr(p) ? 0 : p.inj ? clamp((left - p.inj) / Math.max(1, left), 0, 1) : 1, nxA = live ? 1 - G.missNx(p) : 1, old = p.pos === 'K' || p.pos === 'P' ? 0 : Math.max(0, a - PEAK[p.pos] - 3);   // share of the season he can still play, and years past the age teams pay for
  // His deal is up and the new league year has not started: all a new team gets is a head start on talks, worth a late pick for a good player. His own team still values him in full, since it has him.
  if (S.phase === 'resign' && t !== p.t && p.con && p.con.end < y0 && p.con.tp !== 'tag') return old ? 0 : Math.max(0, G.mvPct(p.pos, p.ovr, a + 1) * .11 * 29 * (p.inj > 17 ? .5 : 1) * (p.pos === 'K' || p.pos === 'P' ? .35 : 1));
  const tag = p.con && p.con.tp === 'tag', n = Math.min(4, end - y0 + 1);
  for (let i = 0; i < n; i++) {
    const o = G.proj(p, i), y = y0 + i, r = p.con && G.row(p, y); let b = G.mvPct(p.pos, o, 25) * (p.pos === 'QB' ? clamp(.35 + (o - 74) * .13, .3, 1.75) : 1); let c = r ? (r[1] + r[3]) / G.cap(y) * 100 : .3; if (i === 0) { b *= w0 * avail; c *= 1 - G.paidP(p, y); } else if (i === 1) b *= nxA;
    b *= i === 0 ? { contend: 1.32, push: 1.15, middle: 1, rebuild: a >= 27 ? .5 : .85, tank: a >= 27 ? .35 : .75 }[dir] : i === 1 ? { contend: 1.05, push: 1, middle: 1, rebuild: a >= 28 ? .75 : 1.05, tank: a >= 28 ? .65 : 1.08 }[dir] : 1;
    let net = b * (1 + .6 * Math.pow(clamp((o - 74) / 23, 0, 1), 1.3)) - c * .92; if (net < 0 && i > 0 && r && r[4] < r[1] * .5) net = 0; v += net * Math.pow(.84, i);
  }
  const rights = G.mvPct(p.pos, p.ovr, a + 1); if (tag) v += rights * 1.15; else if (end === y0) v += rights * .13 * (old ? 0 : avail ? 1 : .35); else if (p.con && p.con.tp === 'rookie') v += rights * .25;
  let pts = v * 29; if (p.pos === 'K' || p.pos === 'P') pts *= .35; if (pts > 0 && p.inj > 4) pts *= live ? (avail ? .95 : .85) : p.inj > 17 ? .85 : p.inj > 8 ? .95 : 1;      // the missed games are counted above; this is the doubt about how he comes back
  if (pts > 0 && old) pts *= Math.pow(.84, old); if (p.req) pts *= .88;
  if (t && p.t !== t && pts > 0) {                                // fit: does he start here?
    const l = G.ros(t).filter(q => q.pos === p.pos).sort((x, y) => y.ovr - x.ovr), s = l[STARTERS[p.pos] - 1]; const up = p.ovr - (s ? s.ovr : 55); pts *= up <= -3 ? .4 : up <= 0 ? .68 : up > 6 ? 1.12 : 1; if (p.pos === 'QB' && l[0] && l[0].ovr >= p.ovr - 1) pts *= .35;
  }
  return Math.max(pts, p.con && G.hit(p, y0) / G.cap(y0) > .02 ? -140 : 0);
};
G.core = (p, t) => { const d = S.T[t].dir, a = G.age(p), base = p.pos === 'QB' && p.ovr >= 82 && a < 34 ? (d === 'tank' || d === 'rebuild' ? 1.25 : 1.9) : p.ovr >= 88 && a <= 28 ? 1.32 : p.ovr >= 90 && a <= 30 ? 1.35 : p.ovr >= 82 && a <= 25 ? 1.2 : 1.04; return p.req || G.onBlock(p) ? Math.min(base, .92) : base; };
// ---------- the trade block: who other teams are looking to move, and why ----------
// A listed player really does cost less: his team stops charging extra to give him up (see G.core and G.judge).
G.onBlock = p => !!(S.tb && S.tb.l.some(e => e.i === p.i && e.t === p.t));
G.blockWhy = (p, t, x) => {                                      // [how badly they want to move him, the reason], or null
  const y = G.capY(), a = G.age(p), k = x.pos[p.pos].indexOf(p), n = STARTERS[p.pos], st = k < n, sell = x.dir === 'tank' || x.dir === 'rebuild', dead = sum(G.deadTr(p, y));
  if (!p.con || p.con.end < y || p.ps || p.ir || p.inj > 8 || p.ovr < 72 || p.pos === 'K' || p.pos === 'P' || p.dy === S.year || p.con.s === S.year && p.con.tp === 'vet' || dead > G.cap(y) * .09) return null;
  if (p.req) return [99, 'He asked for a trade.']; if (p.pos === 'QB' && st && p.ovr >= 76) return null; if (p.ovr >= 86 && a <= 27) return null;
  const save = G.hit(p, y) - G.deadTr(p, y)[0]; let s = 0, w = '';
  const put = (v, m) => { if (v > s) { s = v; w = m; } };
  if (sell && a >= 27 && st) put(3 + (a - 27) * .35 + (p.ovr - 74) * .16 + (x.dir === 'tank' ? 1.2 : 0), 'They are rebuilding and want picks for their veterans.');
  if (G.expiring(p) && st && x.dir !== 'contend' && x.dir !== 'push' && (sell || a >= 27 || p.ovr < 80)) put(3 + (p.ovr - 74) * .18 + (sell ? 1.5 : 0), 'His deal is up after this season and they do not expect to keep him.');
  if (x.room < 4000 && save > 5000 && p.ovr < 86) put(2.6 + save / 6000 - (st && !sell ? 1 : 0), `They are tight against the cap. Moving him saves them ${G.money(save)}.`);
  if (!st && p.ovr >= 74 && a <= 30 && x.pos[p.pos][n - 1]) put(3 + (p.ovr - 74) * .4, `He is stuck behind ${x.pos[p.pos][n - 1].n}.`);
  if (a >= 25 && G.pv(p, t) < -5 && save > 4000) put(2.8 + save / 9000, 'His contract is more than they want to pay.');
  return s ? [s, w] : null;
};
G.tblock = () => {
  if (!G.canTrade()) return []; const key = S.year + S.phase + (S.phase === 'week' ? S.week : '');
  if (!S.tb || S.tb.k !== key) {                                 // most names carry over from week to week, a few come and go
    const old = S.tb ? S.tb.l : [], l = [];
    for (const t in S.T) if (G.ai(t)) {
      const T = S.T[t]; T.dir = T.dir || G.direction(t); const ros = G.act(t).slice().sort((a, b) => b.ovr - a.ovr), pos = {}; for (const q of POS) pos[q] = ros.filter(p => p.pos === q); const x = { dir: T.dir, room: G.room(t, G.capY()), pos }, mx = { tank: 4, rebuild: 3, middle: 2, push: 1, contend: 1 }[T.dir] + (x.room < 0 ? 1 : 0);
      const c = []; for (const p of ros) { const w = G.blockWhy(p, t, x); if (w) c.push({ i: p.i, t, w: w[1], s: w[0] + (old.some(e => e.i === p.i && e.t === t) ? 2.5 : 0) + G.r() * 2 }); } c.sort((a, b) => b.s - a.s); l.push(...c.filter(e => e.s > 4).slice(0, mx).map(e => ({ i: e.i, t, w: e.w })));
    }
    S.tb = { k: key, l };
  }
  return S.tb.l.filter(e => S.P[e.i] && S.P[e.i].t === e.t);
};
G.asset = a => typeof a === 'string' ? S.picks.find(k => k.id === a) : S.P[a];     // picks are 'k..' ids, players are numbers
G.stack = v => v.sort((a, b) => b - a).reduce((s, x, i) => s + (x > 0 ? x * [1, .94, .86, .76, .64, .52, .4][Math.min(i, 6)] : x), 0);
// how does AI team t see: getting `gets`, giving `gives` ?
G.judge = (t, gets, gives, other) => {
  const T = S.T[t], dir = T.dir = T.dir || G.direction(t), y = G.capY(), why = []; const vi = gets.map(a => typeof a === 'string' ? G.pickV(G.asset(a), dir) : G.pv(S.P[a], t)), vo = gives.map(a => typeof a === 'string' ? Math.max(G.pickV(G.asset(a), dir), G.pickV(G.asset(a)) * .94) : Math.max(8, G.pv(S.P[a], t) * G.core(S.P[a], t), G.mktV(S.P[a], t) * (S.P[a].req ? .74 : G.onBlock(S.P[a]) ? .79 : .86)));
  let I = G.stack(vi), O = sum(vo); const pin = gets.filter(a => typeof a !== 'string').map(i => S.P[i]), pout = gives.filter(a => typeof a !== 'string').map(i => S.P[i]);
  const dead = sum(pout, p => G.deadTrade(p, y)); O += sum(pout, p => sum(G.deadTr(p, y))) / G.cap(y) * 100 * 5; const room = G.space(t, y) + sum(pout, p => G.hit(p, y)) - dead - sum(pin, p => { return G.inCost(p, y); });
  for (const p of pout) { const l = G.ros(t).filter(q => q.pos === p.pos && q !== p && !q.inj).concat(pin.filter(q => q.pos === p.pos)); if (l.length < MINP[p.pos] - 1 || (['contend', 'push'].includes(dir) && !l.some(q => q.ovr >= p.ovr - 7) && p.ovr > 74)) { O *= 1.12; why.push(`They would have a hole at ${p.pos} without ${p.n}.`); } if (p.pos === 'QB' && p.ovr >= 82 && !p.req) why.push(`${p.n} is their quarterback. It would take a haul.`); }
  const greed = 1.08 + G.diff() * .08, soft = gets.length ? Math.min(8, O * .02) * (1 - G.diff() * .5) : 0, need = O * greed, gap = need - I; let ok = gap <= soft; if (ok && !pin.length && !pout.length && sum(gets, a => G.pickV(G.asset(a))) < sum(gives, a => G.pickV(G.asset(a))) * 1.01) { ok = false; why.push('Straight pick swaps only happen if they come out ahead.'); }
  if (room < 0 && -room > G.flex(t) * .85) { ok = false; why.unshift(`They cannot fit the money. Short by about ${G.money(-room)}.`); }
  if (!gives.length && I < 0) { ok = false; why.push('They are not taking on that contract for free.'); }
  if (dir === 'tank' || dir === 'rebuild') { if (gets.some(a => typeof a !== 'string' && G.age(S.P[a]) >= 29)) why.push('They are selling. An older player does little for them.'); if (!gets.some(a => typeof a === 'string') && gives.some(a => typeof a !== 'string')) why.push('They want draft picks above everything else.'); }
  if ((dir === 'contend' || dir === 'push') && gives.some(a => typeof a !== 'string') && !pin.length) why.push('They are trying to win now and want players who help on Sunday.');
  return { ok, I, O: need, gap, why, dir, room };
};
// second-best price any other team would pay for him this week
G.mktV = (p, t) => { const k = S.year + S.phase + S.week + '|' + (S.txn.length ? S.txn[0].n + S.txn.length : 0); if (G._mk !== k) { G._mk = k; G._mv = {}; } if (G._mv[p.i] === undefined) { const v = Object.keys(S.T).filter(x => x !== p.t && x !== G.ut()).map(x => G.pv(p, x)).sort((a, b) => b - a); G._mv[p.i] = v[1] || 0; } return G._mv[p.i]; };
G.flex = t => sum(G.ros(t).map(p => G.capY() === S.year && p.con && p.con.rs !== S.year && p.ovr >= 76 && G.age(p) < 32 ? G.restructure(p, 1, true) : 0).sort((a, b) => b - a).slice(0, 4));  // room a team could create
// A no-trade clause gives the player a say, not a wall. He weighs the new team against the one he is on, how happy he is and whether he wants to win now. Above 0 he says yes. His answer for each team holds for the year.
G.ntcV = (p, to) => {
  const f = p.t, d = t => S.T[t].dir || G.direction(t), up = ((S.pw && S.pw[f] || 16) - (S.pw && S.pw[to] || 16)) / 31, h = ((p.i * 7919 + to.charCodeAt(0) * 131 + to.charCodeAt(1) * 977 + (to.charCodeAt(2) || 7) * 389 + S.year * 1009) % 1000) / 1000 - .5; let v = -.3 + up * 1.2 + h * 1.1;
  v += { contend: .35, push: .15, middle: 0, rebuild: -.35, tank: -.55 }[d(to)] - { contend: .4, push: .2, middle: 0, rebuild: -.2, tank: -.35 }[d(f)]; if (p.tr.includes('Ring chaser')) v += up > 0 ? .3 : -.3; if (p.tr.includes('Loyal')) v -= .35; if (G.age(p) >= 31 && up > 0) v += .15;
  v += (60 - p.mor) * .012 + (55 - p.tru) * .006 + (G.onBlock(p) ? .2 : 0) + (p.req ? 1.1 : 0); if (p.pos === 'QB' && G.ros(to).some(q => q.pos === 'QB' && q.ovr >= p.ovr - 1 && !q.inj)) v -= .6; return v;
};
G.ntcOk = (p, to) => !p.con || !p.con.ntc || !S.T[p.t] || G.ntcV(p, to) > 0;
G.ntcNo = (p, to) => `${p.n} used his no-trade clause to turn down the ${S.T[to].nick}. ${p.pos === 'QB' && G.ros(to).some(q => q.pos === 'QB' && q.ovr >= p.ovr - 1 && !q.inj) ? 'They already have a quarterback.' : ['rebuild', 'tank'].includes(S.T[to].dir || G.direction(to)) ? 'He does not want to join a rebuild.' : ['contend', 'push'].includes(S.T[p.t].dir || G.direction(p.t)) ? 'He likes his chances where he is.' : 'He did not see it as a step up.'}`;
// Contract clauses. Real ones are rare: about a dozen no-trade clauses in the league, nearly all quarterbacks, and fewer no-tag clauses. clWant = the ones his agent insists on.
G.clWant = p => { const h = k => ((p.i * 7919 + k * 104729) % 997) / 997, q = p.pos === 'QB' && p.ex >= 3, c = p.con || {}; return { ntc: c.ntc || (q && p.ovr >= 83 ? h(1) < (p.ovr >= 90 ? .75 : .45) : p.ovr >= 95 && h(1) < .1) ? 1 : 0, ntag: c.ntag || (q && p.ovr >= 83 ? h(2) < .22 : p.ovr >= 88 && h(2) < .03) ? 1 : 0 }; };
// what a clause is worth to him, as a share of his yearly pay
G.clVal = (p, k) => { if (p.ovr < 74) return 0; if (G.clWant(p)[k]) return .035; const v = clamp(.008 + (p.ovr - 78) * .0011, .004, .024); return v * (k === 'ntc' ? (p.tr.includes('Loyal') ? 1.35 : 1) * (G.age(p) >= 30 ? 1.25 : 1) : (p.pos === 'RB' ? 1.3 : 1) * (p.tr.includes('Money first') ? 1.3 : 1) * (G.age(p) >= 31 ? .6 : 1)); };
G.clScore = (p, o) => { const w = G.clWant(p); let s = 0; for (const k of ['ntc', 'ntag']) { if (o[k] && !w[k]) s += G.clVal(p, k); if (!o[k] && w[k]) s -= G.clVal(p, k); } return s; };
// Getting a traded player back (p.trd: [old team, year, games on a roster since]). Not by trade until two seasons pass.
// By waiver claim only after four games on someone else's roster. As a free agent, any time.
G.noBack = (p, t) => G.pkOn(p) || (p.trd || []).some(e => e[0] === t && G.capY() < e[1] + 2);
G.noClaim = (p, t) => (p.trd || []).some(e => e[0] === t && G.capY() < e[1] + 2 && e[2] < 4);
G.trdWk = ts => { for (const t of ts) for (const p of G.ros(t)) if (p.trd && !p.ps && !p.ir) for (const e of p.trd) e[2]++; };
// what the user must clear to complete a deal: roster spots in season, and cap room. He does it as part of the trade, not before he can ask.
G.tradeNeed = (u, ga, gb) => {
  const y = G.capY(), pl = l => l.filter(x => typeof x !== 'string').map(i => S.P[i]), out = pl(ga), inn = pl(gb), sp = G.space(u, y) + sum(out, p => G.hit(p, y) - G.deadTrade(p, y)) - sum(inn, p => G.inCost(p, y));
  return { spots: S.phase === 'week' && inn.length ? Math.max(0, G.nAct(u) - out.filter(p => !p.ir && !p.ps).length + inn.length - 53) : 0, cap: sp < 0 && sp < G.space(u, y) && S.phase !== 'resign' ? -sp : 0 };
};
G.tradeBlock = (a, b, ga, gb) => {                              // hard rule problems, or ''
  if (!G.canTrade()) return 'The trade deadline has passed.'; const y = G.capY();
  for (const [t, out, inn, o] of [[a, ga, gb, b], [b, gb, ga, a]]) {
    const po = out.filter(x => typeof x !== 'string').map(i => S.P[i]), pi = inn.filter(x => typeof x !== 'string').map(i => S.P[i]); for (const p of po) { if (G.pkOn(p)) return `${p.n} was just signed off a practice squad, so he has to hold his roster spot through week ${p.pk[1]}.`; if (G.noBack(p, o)) return `The ${S.T[o].nick} traded ${p.n} away, so they cannot trade for him again until two seasons pass. They could sign him if he is released.`; if (!G.ntcOk(p, o)) return G.ntcNo(p, o); if (p.con && p.con.s === S.year && p.con.tp === 'vet' && S.phase === 'fa' && p.newS) return `${p.n} only just signed.`; }
    if (t === G.ut()) { const c = G.tradeNeed(t, out, inn).cap; if (c && c > sum(G.act(t).filter(p => !out.includes(p.i)).map(p => Math.max(0, G.hit(p, y) - G.dead(p, y)[0])))) return `You would be ${G.money(c)} over the cap, more than you could clear with cuts.`; }
  } return '';
};
G.trade = (a, b, ga, gb, ai, cd) => {
  if (cd && Object.keys(G.cdFix(cd, a, b, ga, gb, 1)).length) { const c = JSON.parse(JSON.stringify(cd)); return G.withCd('', c, () => G.trade(a, b, ga, gb, ai)), G.cdFile(c, a, b, ga); }
  const y = G.capY(), nm = (l) => l.map(x => typeof x === 'string' ? G.pickName(G.asset(x)) + (G.cx && G.cx[x] ? ' (conditional)' : '') : S.P[x].n).join(', ') || 'nothing'; const txt = `${S.T[a].nick} send ${nm(ga)} to the ${S.T[b].nick} for ${nm(gb)}.`; const vA = { i: 0, o: 0 };
  const uT = G.ut(), mine = a === uT ? gb : b === uT ? ga : null, theirs = a === uT ? ga : b === uT ? gb : null; const rec = mine ? { got: mine.map(x => ({ x, v: Math.round(typeof x === 'string' ? G.pickV(G.asset(x)) : G.pv(S.P[x])) })), gave: theirs.map(x => ({ x, v: Math.round(typeof x === 'string' ? G.pickV(G.asset(x)) : G.pv(S.P[x])) })), txt, with: a === uT ? b : a, vi: 0, vo: 0 } : null;
  const mv = (l, from, to) => { for (const x of l) { if (typeof x === 'string') { G.asset(x).t = to; continue; } const p = S.P[x], fr = G.paidP(p, y), at = G.paid(y); { const [da, db] = G.deadTr(p, y); G.addDead(from, y, da); G.addDead(from, y + 1, db); } if (S.year < y) G.addDead(from, S.year, G.hit(p, S.year)); if (p.con) { p.con.y = p.con.y.filter(r => r[0] < y ? false : !r[5]).map(r => { const k = r[0] === y ? 1 - fr : 1; return [r[0], Math.round(r[1] * k), 0, Math.round(r[3] * k), Math.round(r[4] * k), 0]; }); p.con.fr = at > 0 ? [y, at] : undefined; if (S.year < y) { p.con.y.unshift([S.year, 0, 0, 0, 0, 0]); } } const wasPS = p.ps; G.place(p, to); p.trd = [...(p.trd || []), [from, y, 0]]; if (wasPS && !p.con) p.con = G.minCon(p); p.req = 0; p.hold = 0; p.mor = clamp(p.mor * .4 + 38, 0, 100); p.tru = 55; } };
  mv(ga, a, b); mv(gb, b, a); G.auto(a, a === uT); G.auto(b, b === uT); const big = [...ga, ...gb].some(x => typeof x === 'string' ? G.asset(x).r === 1 : S.P[x].ovr >= 84);
  G.news('Trade: ' + txt, 'Trade', big ? 1 : 0); for (const x of [...ga, ...gb]) if (typeof x !== 'string' && S.P[x].con && S.P[x].con.ntc) G.news(`${S.P[x].n} agreed to waive his no-trade clause to join the ${S.T[S.P[x].t].nick}.`, S.P[x].t === uT ? 'Your team' : 'Trade', 1); if (rec) { rec.vi = sum(rec.got, z => z.v); rec.vo = sum(rec.gave, z => z.v); G.log('trade', null, uT, rec); }
  for (const t of [a, b]) if (t !== uT || S.U.mode === 'coach') { G.fixRoster(t); if ((G.ai(t) ? G.room(t, y) : G.space(t, y)) < 0) { G.capFix(t, y, 0); G.fixRoster(t); } }
};
// ---------- conditional picks ----------
// A pick sent for a player can go up to a better one, or only change hands at all, if something happens in the next season he plays: he starts enough games, hits a number, makes All-Pro, or his new team gets far enough.
// Everything is settled when that season ends, so only picks from later drafts can carry a condition. Until then both picks are held (lk) and cannot be traded.
// Odds come from 18 simulated seasons: how often projected starters start that share of games, how often each power ranking gets that far, and how often each rating reaches the numbers.
const CDPO = { po: [[1, .92], [3.5, .72], [6.5, .6], [10.5, .56], [14.5, .5], [18.5, .42], [22.5, .31], [26.5, .2], [30.5, .07], [32, .05]], cc: [[1, .4], [3.5, .3], [6.5, .2], [10.5, .15], [14.5, .11], [18.5, .08], [22.5, .03], [26.5, .01], [32, 0]], sb: [[1, .28], [3.5, .18], [6.5, .1], [10.5, .06], [14.5, .04], [18.5, .03], [22.5, .01], [32, 0]] };
const CDS = { QB: [['py', 4000, [.11, .27, .44, .57, .64]], ['py', 4500, [.01, .07, .12, .22, .42]]], RB: [['ry', 1000, [.15, .4, .56, .67, .81]], ['ry', 1300, [.03, .08, .13, .15, .38]]], WR: [['rey', 1000, [.05, .29, .5, .7, .81]], ['rey', 1300, [0, .05, .15, .28, .48]]], TE: [['rey', 700, [.2, .41, .6, .64, .85]], ['rey', 900, [.01, .05, .15, .21, .52]]], EDGE: [['sk', 8, [.33, .49, .58, .63, .73]], ['sk', 10, [.17, .27, .35, .38, .53]]], DT: [['sk', 6, [.19, .3, .32, .36, .44]]] }, CDW = { py: 'throws for', ry: 'runs for', rey: 'has', sk: 'gets' }, CDU = { py: ' yards', ry: ' yards', rey: ' receiving yards', sk: ' sacks' };
const lerpT = (l, x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) { const [a, u] = l[i - 1], [b, v] = l[i]; return u + (v - u) * (x - a) / (b - a); } return l[l.length - 1][1]; };
G.cdY = () => ['end', 'staff', 'resign'].includes(S.phase) ? S.year + 1 : S.year;       // the season conditions are about
G.cdLeft = t => S.phase === 'week' ? S.sched.filter(x => !x.done && (x.a === t || x.h === t)).length : 17;
G.cdTeam = (t, c) => { const r = (S.pw && S.pw[t]) || 16, b = lerpT(CDPO[c], r); if (S.phase !== 'week') return ['pre', 'camp'].includes(S.phase) ? b : b * .6 + { po: .44, cc: .125, sb: .063 }[c] * .4; const w = 1 - G.cdLeft(t) / 17, base = lerpT(CDPO.po, r), cl = S.week >= 10 ? G.clinch()[t] : ''; const po = cl === 'e' ? 0 : cl ? 1 : base * (1 - w) + (G.seeds(S.T[t].conf).includes(t) ? .85 : .15) * w; return c === 'po' ? po : b * Math.min(1.8, po / Math.max(.05, base)); };
// the share of snaps he would play for team t when healthy
G.snapExp = (p, t) => { const l = G.ros(t).filter(q => q.pos === p.pos && q !== p && !q.ps && !q.ir).sort((a, b) => b.ovr - a.ovr), k = l.filter(q => q.ovr >= p.ovr).length; return isOL(p) ? k < STARTERS[p.pos] ? .985 : 0 : G.shareOf(p.pos, k, p, l[k]); };
const CDSN = [[0, .97], [.35, .95], [.53, .92], [.59, .89], [.71, .84], [.76, .8], [.82, .75], [.94, .56], [1, .4], [1.07, .15], [1.2, .05], [1.5, .02], [9, 0]];
// what can be asked of player p on team b, with the odds of each
G.cdOpts = (p, b) => {
  const L = G.cdLeft(b), av = Math.max(0, L - (p.inj ? S.phase === 'week' ? p.inj : G.missNx(p) * 17 : 0)), st = G.ros(b).filter(q => q.pos === p.pos && q !== p && !q.ps && q.ovr >= p.ovr).length < STARTERS[p.pos], o = [], add = (c, n, v) => { if (v >= .03 && v <= .97) o.push({ c, n, i: p.i, b, p: Math.round(v * 100) / 100 }); }; if (L < 3) return o;
  const ex = G.snapExp(p, b), sn = n => av ? Math.max(st ? 0 : .06 * (n < 60 ? 1 : .6), lerpT(CDSN, n / 100 / Math.max(.02, ex) * L / av)) : 0, po = G.cdTeam(b, 'po'), sl = SHR[isOL(p) ? 'OL' : p.pos] ? [35, 50, 65, 75, 85].map(n => [n, sn(n)]).filter(q => q[1] >= .03 && q[1] <= .97) : [], k2 = sl.filter(q => q[1] >= .6).pop() || sl[0]; for (const [n, v] of sl.slice(-4)) add('sn', n, v);
  for (const [s, n, l] of CDS[p.pos] || []) { const m = s === 'sk' ? Math.max(1, Math.round(n * L / 17)) : Math.round(n * L / 17 / 50) * 50; add(s, m, l[p.ovr < 75 ? 0 : p.ovr < 80 ? 1 : p.ovr < 85 ? 2 : p.ovr < 90 ? 3 : 4] * (st ? 1 : .15) * Math.min(1, av / L)); }
  if (p.ovr >= 85 && p.pos !== 'P' && L >= 9) add('ap', 0, (p.ovr >= 95 ? .25 : p.ovr >= 90 ? .09 : .04) * (st ? 1 : 0)); add('po', 0, po); if (k2) add('sp', k2[0], k2[1] * po); add('cc', 0, G.cdTeam(b, 'cc')); add('sb', 0, G.cdTeam(b, 'sb')); return o;
};
G.cdSame = (a, b) => a.c === b.c && a.n === b.n && a.i === b.i;
G.cdTxt = d => { const n = S.P[d.i] ? S.P[d.i].n : 'the player', T = `the ${S.T[d.b].nick}`, more = d.g0 && Object.values(d.g0).some(Boolean) || !d.g0 && S.phase === 'week' && S.week > 1 ? ' more' : ''; const way = d.g0 && d.g0.sn || !d.g0 && S.phase === 'week' && S.week > 1 ? ' the rest of the way' : ''; return d.c === 'sn' ? `${n} plays ${d.n}% of the snaps${way}` : d.c === 'sp' ? `${n} plays ${d.n}% of the snaps${way} and ${T} make the playoffs` : d.c === 'gs' ? `${n} starts ${d.n}${more} games` : d.c === 'gp' ? `${n} starts ${d.n}${more} games and ${T} make the playoffs` : d.c === 'ap' ? `${n} makes All-Pro` : d.c === 'po' ? `${T} make the playoffs` : d.c === 'cc' ? `${T} reach the conference championship` : d.c === 'sb' ? `${T} reach the Super Bowl` : `${n} ${CDW[d.c]} ${d.n.toLocaleString('en-US')}${more}${CDU[d.c]}`; };
G.cdSt = (d, k) => { const p = S.P[d.i]; return Math.max(0, ((p && p.st && p.st[k]) || 0) - ((d.g0 && d.g0[k]) || 0)); };
G.cdSn = d => { const p = S.P[d.i], n = p ? G.snTeam(d.b, p.pos) - ((d.g0 && d.g0.tn) || 0) : 0; return n > 0 ? Math.min(100, G.cdSt(d, 'sn') / n * 100) : 0; };
G.cdMet = d => { const p = S.P[d.i], po = S.T[d.b].po || 0; return d.c === 'sn' ? G.cdSn(d) >= d.n : d.c === 'sp' ? G.cdSn(d) >= d.n && po >= 1 : d.c === 'gs' ? G.cdSt(d, 'gs') >= d.n : d.c === 'gp' ? G.cdSt(d, 'gs') >= d.n && po >= 1 : d.c === 'ap' ? !!(p && p.hon.some(h => h[0] === d.y && h[1] === 'All-Pro')) : d.c === 'po' ? po >= 1 : d.c === 'cc' ? po >= 3 : d.c === 'sb' ? po >= 4 : G.cdSt(d, d.c) >= d.n; };
// which picks of team t can carry a condition, and what each could turn into
G.cdOk = k => k && !k.n && !k.lk && !k.used && k.y > G.cdY();
G.cdUps = (k, out = []) => G.picksOf(k.t).filter(z => z !== k && G.cdOk(z) && !out.includes(z.id) && G.pickV(z) > G.pickV(k) * 1.12).sort((a, b) => (a.y !== k.y) - (b.y !== k.y) || G.pickV(a) - G.pickV(b));
// Prices a deal with its conditions. The other team shades the odds its own way.
G.withCd = (t, cd, f) => { const ks = Object.keys(cd || {}); if (!ks.length) return f(); G.cx = {}; G.cxu = ks.map(k => cd[k].up).filter(Boolean); for (const k of ks) { const a = G.asset(k), d = cd[k]; if (a) G.cx[k] = { up: d.up, p: clamp(d.p * (!t ? 1 : a.t === t ? 1.05 : .93), 0, 1) }; } try { return f(); } finally { G.cx = null; G.cxu = null; } };
// drops conditions that no longer fit the deal: { pick id: { up, c, n, i, b, p } }
G.cdFix = (cd, a, b, ga, gb, fin) => { for (const k in cd) { const d = cd[k], x = G.asset(k), mine = ga.includes(k), z = d.up && G.asset(d.up), pl = mine ? gb : ga; if (!x || !mine && !gb.includes(k) || !G.cdOk(x) || !pl.includes(d.i) || d.b !== (mine ? a : b) || d.up && (!z || z.t !== x.t || !G.cdOk(z) || ga.includes(d.up) || gb.includes(d.up) || Object.keys(cd).some(q => q !== k && cd[q].up === d.up))) { delete cd[k]; continue; } const o = G.cdOpts(S.P[d.i], d.b).find(q => G.cdSame(q, d)); if (o) d.p = o.p; else if (!fin) delete cd[k]; } return cd; };
// after the trade: put the conditions on file and hold the picks
G.cdFile = (cd, a, b, ga) => { G.snFix(); for (const k in cd) { const d = cd[k], x = G.asset(k), pay = ga.includes(k) ? a : b, to = pay === a ? b : a, y = G.cdY(), p = S.P[d.i], id = 'c' + (++S.nid); if (!d.up) x.t = pay; x.lk = id; if (d.up) G.asset(d.up).lk = id; (S.cds = S.cds || []).push({ id, k, up: d.up || null, c: d.c, n: d.n, i: d.i, b: d.b, pay, to, y, g0: y === S.year && p.st ? { sn: p.st.sn || 0, tn: G.snTeam(d.b, p.pos), gs: p.st.gs || 0, py: p.st.py || 0, ry: p.st.ry || 0, rey: p.st.rey || 0, sk: p.st.sk || 0 } : null }); } };
G.cdDone = () => {
  const u = G.ut(); for (const d of (S.cds || []).filter(d => d.y <= S.year)) {
    const x = G.asset(d.k), z = d.up && G.asset(d.up), ok = d.y === S.year && G.cdMet(d), rd = k => `${k.y} round ${k.r} pick`, us = d.pay === u || d.to === u; if (x) delete x.lk; if (z) delete z.lk; if (!x) continue;
    if (d.up) { if (ok && z) { x.t = d.pay; z.t = d.to; } } else if (ok) x.t = d.to;
    for (const e of S.txn) if (e.k === 'trade' && e.got && e.gave) for (const l of ['got', 'gave']) { const q = e[l].findIndex(w => w.x === d.k); if (q < 0) continue; if (d.up && ok && z) e[l][q].x = d.up; else if (!d.up && !ok) e[l].splice(q, 1); }
    const P = S.T[d.pay].nick, Q = S.T[d.to].nick, why = G.cdTxt(d); G.news(ok ? `Trade condition met (${why}). The ${Q} get the ${P}' ${d.up && z ? `${rd(z)} instead of the ${rd(x)}` : rd(x)}.` : `Trade condition not met (${why}). ${d.up ? `The ${Q} keep the ${rd(x)}.` : `The ${P} keep their ${rd(x)}.`}`, us ? 'Your team' : 'Trade', us ? 1 : 0);
  } S.cds = (S.cds || []).filter(d => d.y > S.year);
};
// Some offers for one of your players come with a condition: a lesser pick now that can grow into more than the plain offer.
G.cdOffer = o => {
  if (!o || o.cd || o.wants.length !== 1 || typeof o.wants[0] === 'string' || G.r() > .6) return o; const p = S.P[o.wants[0]], ks = o.gives.filter(a => typeof a === 'string' && G.cdOk(G.asset(a))).sort((a, b) => G.pickV(G.asset(b)) - G.pickV(G.asset(a))); if (!ks.length) return o; const X = G.asset(ks[0]), V = G.pickV(X), rest = o.gives.filter(a => a !== X.id), l = [];
  const op = G.cdOpts(p, o.t).filter(d => d.p >= .25 && d.p <= .85), pk = G.picksOf(o.t).filter(k => G.cdOk(k) && !rest.includes(k.id) && k.y === X.y); for (const lo of pk) { const v = G.pickV(lo); if (v >= V || v < V * .3) continue; for (const hi of pk) { const w = G.pickV(hi); if (hi === lo || w < V || hi.r === lo.r) continue; for (const d of op) { const e = v * (1 - d.p) + w * d.p; if (e > V * .97 && e < V * 1.15) l.push({ ...o, gives: [lo.id, ...rest], cd: { [lo.id]: { ...d, up: hi.id } } }); } } }
  for (const q of G.shuffle(l).slice(0, 6)) if (G.withCd(q.t, q.cd, () => G.judge(q.t, q.wants, q.gives)).ok) return q; return o;
};
// What would the AI team want added? Tries the user's picks first, then players.
G.sweeten = (t, gets, gives, ut) => {
  const j = G.judge(t, gets, gives); if (j.ok) return { ok: 1 }; if (j.room < 0 && -j.room > G.flex(t) * .85) return { no: j.why[0] }; const pool = [...G.picksOf(ut).map(k => k.id), ...G.ros(ut).filter(p => p.ovr >= 68 && !p.inj && !p.ir && !G.noBack(p, t)).map(p => p.i)].filter(a => !gets.includes(a) && !(G.cxu && G.cxu.includes(a))); let best = null;
  const tryIt = add => { const q = G.judge(t, gets.concat(add), gives); if (q.ok) { const c = sum(add, a => typeof a === 'string' ? G.pickV(G.asset(a)) : Math.max(0, G.pv(S.P[a])) * 1.05); if (!best || c < best.c) best = { add, c }; } };
  for (const a of pool) tryIt([a]); const over = () => !best || best.c > Math.max(j.gap * 1.35, 60);      // one piece that costs far more than the gap is a bad ask, so packages of picks get a look too
  if (over()) { const pk = G.picksOf(ut).filter(k => !gets.includes(k.id) && !(G.cxu && G.cxu.includes(k.id))).sort((a, b) => G.pickV(b) - G.pickV(a)).slice(0, 14).map(k => k.id); for (let i = 0; i < pk.length; i++) for (let k = i + 1; k < pk.length; k++) tryIt([pk[i], pk[k]]); if (over()) for (let i = 0; i < Math.min(7, pk.length); i++) for (let k = i + 1; k < Math.min(9, pk.length); k++) for (let m = k + 1; m < pk.length; m++) tryIt([pk[i], pk[k], pk[m]]);
    if (over()) { const pl = pool.filter(a => typeof a !== 'string' && G.pv(S.P[a]) > 0).sort((a, b) => G.pv(S.P[b]) - G.pv(S.P[a])).slice(0, 12); for (const a of pl) for (let i = 0; i < Math.min(8, pk.length); i++) { tryIt([a, pk[i]]); for (let k = i + 1; k < Math.min(8, pk.length); k++) tryIt([a, pk[i], pk[k]]); } } }
  return best ? { add: best.add } : { no: 'Nothing you have closes that gap.' };
};
// How well a player suits team t once the assets in `out` are gone: { k: 'start' | 'depth' | 'up' | 'no', up: points better than the starter he would push }
G.tfit = (p, t, out = []) => {
  const live = G.irOpen(), l = G.ros(t).filter(q => q.pos === p.pos && q !== p && !q.ps && !out.includes(q.i) && !(live && q.inj > 6)).sort((a, b) => b.ovr - a.ovr), s = l[STARTERS[p.pos] - 1], o = s ? s.ovr : 55, up = p.ovr - o;
  return { up, k: up > 0 ? 'start' : G.age(p) <= 24 && p.pot >= o + 2 ? 'up' : l.length < MINP[p.pos] && up > -8 ? 'depth' : 'no' };
};
// Build an offer from team t for the user's assets `want`. Among fair packages it leans to what suits the other side: starters at weak spots, and picks or youth for a rebuild.
G.offerFor = (t, want, ut) => {
  const T = S.T[t]; T.dir = T.dir || G.direction(t); for (const a of want) if (typeof a !== 'string' && (!G.ntcOk(S.P[a], t) || G.noBack(S.P[a], t))) return null; const pool = [...G.picksOf(t).map(k => k.id), ...G.ros(t).filter(p => p.ovr >= 66 && p.ovr < 84 && G.pv(p) > 20 && G.age(p) < 29 && !G.outYr(p) && !G.noBack(p, ut) && G.tfit(p, ut, want).k !== 'no').map(p => p.i)]; const V = sum(want, a => typeof a === 'string' ? G.pickV(G.asset(a), T.dir) : G.pv(S.P[a], t)); if (V < 6) return null;
  const gr = 1 / (1.09 + G.diff() * .08), val = a => typeof a === 'string' ? Math.max(G.pickV(G.asset(a), T.dir), G.pickV(G.asset(a)) * .94) : Math.max(G.pv(S.P[a], t) * G.core(S.P[a], t), G.mktV(S.P[a], t) * .86); const its = pool.map(a => ({ a, v: val(a) })).filter(x => x.v <= V * gr && x.v > 2).sort((x, y) => y.v - x.v); let best = null;
  const ud = S.T[ut].dir || G.direction(ut), win = ud === 'contend' || ud === 'push', sell = ud === 'rebuild' || ud === 'tank', fit = a => { if (typeof a === 'string') return sell ? .03 : win ? -.01 : 0; const p = S.P[a], f = G.tfit(p, ut, want), g = G.age(p); return (f.k === 'start' ? .01 + Math.min(f.up, 10) * .005 : 0) + (win ? (f.k === 'start' ? .01 : f.k === 'up' ? -.02 : 0) : sell ? (g <= 24 ? .04 : g >= 27 ? -.06 : 0) : 0); };
  for (const x of its) x.f = fit(x.a); const seed = its.map((x, i) => i).filter(i => i < 26 || its[i].f > .035 && its[i].v > V * .25);
  for (const i of seed) { let s = its[i].v, l = [its[i].a], fv = its[i].f * s; for (let k = i + 1; k < its.length && l.length < 3; k++) if (s + its[k].v <= V * gr && (typeof its[k].a === 'string' || !l.some(a => typeof a !== 'string' && S.P[a].pos === S.P[its[k].a].pos))) { s += its[k].v; l.push(its[k].a); fv += its[k].f * its[k].v; } const j = s / V + fv / s + (typeof l[0] === 'string' ? .03 : 0) - l.length * .012 - avg(l, a => typeof a === 'string' ? (G.asset(a).y - G.draftY()) * .09 : 0) + G.r() * .02; if (!best || j > best.j) best = { j, s, l }; }
  if (!best || best.s < V * .5) return null; const g = G.judge(t, want, best.l); if (!g.ok) return null; return { t, gives: best.l, wants: want, v: best.s };
};
G.shop = (want, ut) => Object.keys(S.T).filter(t => t !== ut).map(t => G.offerFor(t, want, ut)).filter(Boolean).sort((a, b) => sum(b.gives, x => typeof x === 'string' ? G.pickV(G.asset(x)) : G.pv(S.P[x])) - sum(a.gives, x => typeof x === 'string' ? G.pickV(G.asset(x)) : G.pv(S.P[x]))).slice(0, 6);
// AI teams dealing with each other, and calling you
G.need = t => { const o = {}; for (const pos of POS) { const l = G.ros(t).filter(p => p.pos === pos).sort((a, b) => b.ovr - a.ovr), n = STARTERS[pos], w = pos === 'QB' ? 2.2 : ['K', 'P', 'RB', 'C'].includes(pos) ? .5 : 1; o[pos] = Math.max(0, 79 - avg(l.slice(0, n).concat(Array(Math.max(0, n - l.length)).fill({ ovr: 55 })), p => p.ovr)) * w + Math.max(0, MINP[pos] - l.length) * 5; } return o; };
G.aiTrades = n => {
  G.tblock(); const all = Object.keys(S.T).filter(t => t !== G.ut() || S.U.mode === 'coach'), buy = G.shuffle(all.filter(t => ['contend', 'push'].includes(S.T[t].dir))), sell = G.shuffle(all.filter(t => ['tank', 'rebuild'].includes(S.T[t].dir))); let done = 0;
  for (const b of buy) {
    if (done >= n) break; const nd = G.need(b), ps = Object.keys(nd).sort((x, y) => nd[y] - nd[x]).slice(0, 3); let c = [];
    for (const s of sell) for (const p of G.ros(s)) if (ps.includes(p.pos) && p.ovr >= 76 && !p.inj && !p.ir && !(p.pos === 'QB' && p.ovr > 80) && (G.age(p) >= 26 || p.req) && G.ntcOk(p, b) && !G.noBack(p, b)) c.push(p); c = c.sort((x, y) => (G.onBlock(y) ? 5 : 0) + (G.expiring(y) ? 4 : 0) + y.ovr - (G.onBlock(x) ? 5 : 0) - (G.expiring(x) ? 4 : 0) - x.ovr).slice(0, 6);
    for (const p of c) { const cost = Math.max(G.pv(p, p.t) * G.core(p, p.t), G.mktV(p, p.t) * .8) * 1.06 + sum(G.deadTr(p, G.capY())) / G.cap(G.capY()) * 500, w = G.pv(p, b); if (w < cost * 1.02) continue; const pk = G.picksOf(b).filter(k => { const v = G.pickV(k, S.T[p.t].dir); return v >= cost && G.pickV(k, S.T[b].dir) <= w * 1.05; }).sort((x, y) => G.pickV(x) * (1 + (x.y - G.draftY()) * .45) - G.pickV(y) * (1 + (y.y - G.draftY()) * .45))[0]; if (!pk) continue; const j = G.judge(p.t, [pk.id], [p.i]), j2 = G.judge(b, [p.i], [pk.id]); if (j.gap <= 15 && j2.room > -G.flex(b) * .75) { G.trade(b, p.t, [pk.id], [p.i], 1); done++; break; } }
  }
};
// A team that is not chasing a title calls a user who is: a player who would start for you, for your draft picks only. They ask for the least that gets it done.
G.sellCall = u => {
  const y = G.capY(), bk = G.tblock().map(e => e.i), sp = Math.max(0, G.space(u, y)) + G.flex(u) * .5, mine = G.picksOf(u), had = (S.offers || []).filter(G.offLive).flatMap(o => o.gives), c = [];
  for (const t in S.T) { if (t === u) continue; const d = S.T[t].dir = S.T[t].dir || G.direction(t); if (d === 'contend') continue; for (const p of G.act(t)) { const on = bk.includes(p.i); if (p.ovr < 72 || p.inj > 2 || p.ir || p.pos === 'K' || p.pos === 'P' || had.includes(p.i) || d === 'push' && !on || !on && !p.req && G.age(p) < 26 || p.pos === 'QB' && p.ovr >= 80 && !on && !p.req || !G.ntcOk(p, u) || G.noBack(p, u) || G.inCost(p, y) > sp) continue; const f = G.tfit(p, u); if (f.k !== 'start' || f.up < 2) continue; c.push({ p, t, w: Math.min(f.up, 12) * (on ? 4 : 1) * (p.req ? 2 : 1) * (G.expiring(p) ? 1.6 : 1) * (d === 'tank' ? 1.5 : d === 'rebuild' ? 1.3 : d === 'middle' ? .7 : .5) }); } }
  for (let n = 0; n < 14 && c.length; n++) {
    const x = G.wpick(c, z => z.w); c.splice(c.indexOf(x), 1); const top = G.pv(x.p, u) * 1.15; let best = null; if (top < 4) continue;
    const go = l => { const v = sum(l, k => G.pickV(k)), r = sum(l, k => G.pickV(k) * (1 + (k.y - G.draftY()) * .3)) * (1 + (l.length - 1) * .06); if (v <= top && (!best || r < best.r) && G.judge(x.t, l.map(k => k.id), [x.p.i]).ok) best = { v, r, l }; };
    for (const k of mine) go([k]); for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) go([mine[i], mine[j]]);
    if (best) return { t: x.t, gives: [x.p.i], wants: best.l.map(k => k.id), v: best.v, y: S.year };
  }
  return null;
};
// the same call again: the same player coming to you, or the same player of yours
G.offSame = (a, b) => typeof a.wants[0] === 'string' ? a.gives[0] === b.gives[0] : a.wants[0] === b.wants[0];
G.aiOffers = () => {                                             // incoming calls to a user GM
  const u = G.ut(); if (!G.gm() || !G.canTrade()) return null; const ud = S.T[u].dir || G.direction(u), win = ud === 'contend' || ud === 'push';
  if (win && G.r() < (ud === 'contend' ? .88 : .65)) { const o = G.sellCall(u); if (o) return o; }
  const mine = G.ros(u).filter(p => !p.block && p.ovr >= 73 && !p.inj && !p.ir && !(p.pos === 'QB' && p.ovr > 82) && G.pv(p) > 15); if (!mine.length) return null; const p = G.wpick(mine, x => (G.expiring(x) ? 2 : 1) * (x.req ? 5 : 1) * (S.T[u].dir === 'tank' || S.T[u].dir === 'rebuild' ? (G.age(x) > 27 ? 3 : 1) : 1)); let l = G.shop([p.i], u); if (win) l = l.filter(o => o.gives.some(a => typeof a !== 'string' && G.tfit(S.P[a], u, [p.i]).k === 'start'));      // nobody offers a contender picks alone for a player it needs
  return l.length ? { ...G.cdOffer(G.pick(l.slice(0, 3))), y: S.year } : null;
};

// The user's own trade block. Listed players draw calls every week, from up to three teams at a time, busiest near the deadline.
const BLK_MAX = 8;
G.blkList = () => G.gm() ? G.ros(G.ut()).filter(p => p.block).sort((a, b) => b.ovr - a.ovr) : [];
G.blkOffer = (p, ch) => {
  if (G.r() > ch || p.ir) return 0; const u = G.ut(), on = S.offers.filter(o => o.wants.includes(p.i)); if (on.length >= 3) return 0; const l = G.shop([p.i], u).filter(o => !on.some(z => z.t === o.t)); if (!l.length) return 0;
  S.offers.push({ ...G.cdOffer(G.wpick(l.slice(0, 4), o => 4 - l.indexOf(o))), y: S.year, ...(S.phase === 'week' ? { w: S.week } : {}) }); return 1;
};
G.blkCalls = () => { if (!G.gm() || !G.canTrade()) return; S.offers = S.offers || []; const late = S.phase === 'week' && S.week >= G.deadline - 1; for (const p of G.blkList()) { G.blkOffer(p, late ? .95 : .6); G.blkOffer(p, late ? .7 : .2); } };
// how many teams he would clearly improve and that would make an offer today, worked out once a week per player
G.blkInt = p => { const k = S.year + S.phase + S.week + '|' + p.i + '|' + p.t; G._bi = G._bi || {}; if (G._bi[k] === undefined) G._bi[k] = Object.keys(S.T).filter(t => { if (t === G.ut()) return false; const s = G.ros(t).filter(q => q.pos === p.pos).sort((a, b) => b.ovr - a.ovr)[STARTERS[p.pos] - 1]; return p.ovr > (s ? s.ovr : 55) + 3 && !!G.offerFor(t, [p.i], G.ut()); }).length; return G._bi[k]; };
G.blkPut = p => {
  if (p.block) { p.block = 0; return ''; } if (G.pkOn(p)) return `He has to hold his roster spot through week ${p.pk[1]}.`; if (!G.canTrade()) return 'The trade window is closed.'; if (G.blkList().length >= BLK_MAX) return `You can list ${BLK_MAX} players at a time.`; if (p.ps || p.ir) return p.ir ? 'He is on injured reserve.' : 'Practice squad players cannot be traded.';
  p.block = 1; if (p.blkY !== S.year) { p.blkY = S.year; if (p.req) p.mor = clamp(p.mor + 6, 0, 100); else { p.mor = clamp(p.mor - 8, 0, 100); p.tru = clamp(p.tru - 8, 0, 100); } S.offers = S.offers || []; G.blkOffer(p, 1); } return '';
};

// ---------- AI roster and cap upkeep ----------
G.ai = t => t !== G.ut() || S.U.mode === 'coach' || !!S.auto;
// Cap room once every open spot up to 53 is filled at the minimum. This is what a front office really has to spend.
G.room = (t, y = S.year) => { if (y > S.year) return G.space(t, y); const n = G.nAct(t), off = !['pre', 'week', 'playoffs', 'end'].includes(S.phase); return G.space(t, y) - (Math.max(0, 53 - n) + (off && n >= 53 ? 2 : 0)) * G.minSal(1, y); };
// what an AI team lets itself spend: this year's room, held back if next year is already tight
G.budget = (t, y = S.year) => Math.min(G.room(t, y), G.space(t, y + 1) - 12000);
G.capFix = (t, y, want = 0) => {
  let n = 0, cuts = 0; const inS = S.phase === 'week' || S.phase === 'playoffs', ms = G.minSal(1, y), T = S.T[t], mine = t === G.ut() && !G.ai(t), done = () => (mine ? G.space(t, y) : G.room(t, y)) >= want;
  while (!done() && n++ < 40) {
    const l = G.ros(t), tight = G.space(t, S.year + 1) < 20000;
    // move salary into bonus, a few times a year at most, and only while next year can carry it
    if (y === S.year && l.filter(p => p.con && p.con.rs === S.year).length < (tight ? 1 : 4)) { const r = l.filter(p => p.con && p.con.rs !== S.year && p.ovr >= 76 && G.age(p) < 32).sort((a, b) => G.restructure(b, 1, true) - G.restructure(a, 1, true))[0]; if (r && G.restructure(r, 1, true) > 1500) { G.restructure(r, 1); continue; } }
    const k = G.nAct(t) <= 53 ? ms : 0, c = l.filter(p => p.con && !G.pkOn(p)).map(p => { const h = G.hit(p, y), [d, d2] = G.dead(p, y), s = h - d - k; return { p, s, d2, v: s - d2 * .8 - G.mv(p, y) * (p.ovr >= 80 ? 1.1 : .8) }; }).filter(x => x.s > 300 && x.d2 < x.s * 1.5 && !(x.p.pos === 'QB' && x.p.ovr > 78) && (x.p.ovr < 84 || n > 14)).sort((a, b) => b.v - a.v)[0]; if (!c || inS && ++cuts > 3) break; G.cut(c.p, false, true);
  }
  // Still short: veterans take pay cuts to stay, which is how real teams close the last gap. Never under the minimum, never a rookie deal or guaranteed money.
  if (!mine && y === S.year && !done()) for (const p of G.ros(t).filter(p => p.con && p.con.tp !== 'rookie').sort((a, b) => (G.row(b, y) || [0, 0])[1] - (G.row(a, y) || [0, 0])[1])) { const r = G.row(p, y); if (!r) continue; const cut = Math.min(want - G.room(t, y), Math.max(0, Math.round((r[1] - Math.max(G.minSal(p.ex, y), r[4])) * .5) * (1 - G.paidP(p, y)))); if (cut > 100) { r[1] -= Math.round(cut); p.mor = clamp(p.mor - 4, 0, 100); } if (done()) break; }
  // Out of moves: spread what is left of the dead money over the next three years, standing in for the reworked extensions a real team would sign.
  const D = T.dead, o = Math.min(want - G.room(t, y), D[y] || 0); if (!mine && y === S.year && o > 0) { D[y] -= Math.round(o); for (let i = 1; i < 4; i++) D[y + i] = (D[y + i] || 0) + Math.round(o / 3); }
};
// Someone the user lets go, whether for good or on the way to his practice squad. Under four seasons he goes through waivers all year.
// Longer than that, only once the trade deadline is past. First team in line that wants him gets him, and takes on his contract.
G.wvMust = p => !p.ps && (p.ex < 4 || S.phase === 'playoffs' || S.phase === 'week' && S.week > G.deadline + 1);
G.waive = (p, from) => {
  if (p.t !== 'FA' || !G.wvMust(p)) return null; const con = G._wc && G._wc.i === p.i && G._wc.con || G.minCon(p, G.capY() > S.year ? 2 : 1), w = { i: p.i, from, con };
  if (G.r() > (p.ovr < 66 ? .35 : p.ovr < 70 ? .6 : 1)) return null;   // most fringe players clear
  for (const t of G.wvOrder()) if (t !== from && G.ai(t) && G.wvWants(t, w)) { S.wv = S.wv || []; G.wvAward(w, t); G.wvRoom(t, [p.i]); return S.T[p.t] && p.t !== from ? p.t : null; }
  return null;
};
// the front office uses injured reserve: long injuries go on it, healthy players worth a spot come off
G.aiIR = t => {
  if (!G.irOpen()) return; for (const p of G.act(t)) if (p.inj >= IR_MIN) G.toIR(p);
  for (const p of G.irs(t).sort((a, b) => b.ovr - a.ovr)) { const l = G.act(t).map(q => q.ovr).sort((a, b) => a - b); if (!G.irNo(p) && (l.length < 53 || p.ovr > l[3])) G.offIR(p); }
};
// ---------- waiver wire ----------
// Under four seasons, or anyone once the trade deadline is past. The claiming team takes over his contract; the old team keeps the bonus.
G.wvRule = p => ['camp', 'pre', 'week'].includes(S.phase) && p.ovr >= 58 && !!p.con && (p.ex < 4 || S.phase === 'week' && S.week > G.deadline + 1);
G.wvCon = p => { const y = S.year, k = 1 - G.paidP(p, y), at = G.paid(y), c = { ...p.con, y: p.con.y.filter(r => r[0] >= y && !r[5]).map(r => { const z = r[0] === y ? k : 1; return [r[0], Math.round(r[1] * z), 0, Math.round(r[3] * z), Math.round(r[4] * z), 0]; }) }; delete c.rs; delete c.fr; if (at > 0) c.fr = [y, at]; return c.y.length ? c : null; };
G.wire = pos => (S.wv || []).filter(w => { const p = S.P[w.i]; return p && p.wv && p.t === 'FA' && (!pos || p.pos === pos); }).sort((a, b) => S.P[b.i].ovr - S.P[a.i].ovr);
// first call goes to the worst team: draft order through week 3, then this year's standings
G.wvOrder = () => { const ts = Object.keys(S.T); return S.phase === 'week' && S.week > 3 ? ts.sort((a, b) => G.pct(S.T[a]) - G.pct(S.T[b]) || (S.pw[b] || 0) - (S.pw[a] || 0)) : S.order && S.order.length === ts.length ? S.order.slice() : ts.sort((a, b) => S.T[a].lw - S.T[b].lw); };
G.wvHit = w => { const r = w.con.y[0]; return r[0] === S.year ? r[1] + r[3] : 0; };
// would this AI team put in a claim? Settled per player and team, so asking twice gives the same answer
G.wvWants = (t, w) => { const p = S.P[w.i]; if (t === w.from || G.noClaim(p, t) || G.space(t) < G.wvHit(w)) return false; const l = G.act(t).filter(q => q.pos === p.pos && !q.inj).sort((a, b) => b.ovr - a.ovr), up = p.ovr - (l[IDEAL[p.pos] - 1]?.ovr ?? 50), roll = ((p.i * 7919 + t.charCodeAt(0) * 104729 + t.charCodeAt(1) * 1299 + S.week * 31 + S.year) % 1000) / 1000; return up > 0 && roll < clamp(.004 + (p.ovr - 62) * .012 + up * .005 + (G.age(p) < 25 ? Math.max(0, p.pot - 74) * .01 : 0), .01, .45); };
G.wvAward = (w, t) => { const p = S.P[w.i]; G.place(p, t); p.con = w.con; p.mor = 58; p.tru = 55; S.wv = S.wv.filter(x => x !== w); S.wvl = [{ i: p.i, n: p.n, pos: p.pos, t, from: w.from, y: S.year, w: S.phase === 'week' ? S.week : 0, me: G.wvMe === p.i ? 1 : 0 }, ...(S.wvl || [])].slice(0, 40); if (p.ovr >= 70 || t === G.ut()) G.news(`${S.T[t].nick} claim ${p.pos} ${p.n} off waivers from the ${S.T[w.from].nick}.`, 'Transactions'); };
// make room without cutting the man just claimed
G.wvRoom = (t, keep) => { let n = 0; while (G.nAct(t) > 53 && n++ < 5) { const l = G.act(t), c = {}; l.forEach(q => c[q.pos] = (c[q.pos] || 0) + 1); const k = l.filter(q => !keep.includes(q.i) && !G.pkOn(q) && c[q.pos] > MINP[q.pos]).sort((a, b) => a.ovr + (a.pot - a.ovr) * .35 + G.deadSum(a) / 900 - (b.ovr + (b.pot - b.ovr) * .35 + G.deadSum(b) / 900))[0]; if (!k) break; G.cut(k, false, true); } G.fixRoster(t); };
// the most cap this year's cuts could open up
G.clear = u => sum(G.act(u).map(p => Math.max(0, G.hit(p, S.year) - G.dead(p, S.year)[0])));
// Over 53 or over the cap in season. He can get there by claiming or signing someone, but has to fix it before the next game (G.ready stops him).
G.over = u => ['week', 'playoffs'].includes(S.phase) ? { spots: Math.max(0, G.nAct(u) - 53), cap: Math.max(0, -G.space(u)) } : { spots: 0, cap: 0 };
G.claim = p => {
  const u = G.ut(), w = (S.wv || []).find(x => x.i === p.i); if (!w || !p.wv) return { no: `${p.n} is no longer on waivers.` }; if (G.noClaim(p, u)) return { no: `You traded ${p.n} away, so you cannot claim him until he has spent four games on another roster. If he clears waivers, you can sign him.` }; if (G.wvHit(w) - G.space(u) > G.clear(u)) return { no: `He counts ${G.money(G.wvHit(w))} on your cap, and you do not have the room.` };
  G.wvMe = p.i; try { for (const t of G.wvOrder()) { if (t === u) { G.wvAward(w, u); G.auto(u, true); G.log('sign', p, u, { apy: G.hit(p), yrs: G.yrsLeft(p), mv: G.mv(p) }); return { ok: 1, t: u, m: `${p.n} is yours. He keeps his old contract.${G.over(u).spots ? ' You are over 53, so someone has to go before your next game.' : ''}` }; } if (t !== u && G.wvWants(t, w)) { G.wvAward(w, t); G.wvRoom(t, [p.i]); return { lost: 1, t, m: `The ${S.T[t].nick} claimed ${p.n} too, and they were ahead of you in line.` }; } } } finally { G.wvMe = null; }
  return { no: 'The claim did not go through.' };
};
G.wvClear = () => {                                              // the window closes: AI claims go through, everyone else is a free agent
  const l = G.wire(), got = {}, ord = G.wvOrder().filter(t => G.ai(t)); S.wv = l; for (const w of l) for (const t of ord) if (!got[t] && G.wvWants(t, w)) { got[t] = w.i; G.wvAward(w, t); break; }
  for (const w of S.wv) if (S.P[w.i]) S.P[w.i].wv = 0; S.wv = []; for (const p of G.all()) if (p.wv) p.wv = 0; for (const t in got) G.wvRoom(t, [got[t]]);
};
G.fixRoster = (t, final) => {                                    // get to 53 with enough bodies everywhere
  if (G.ai(t)) G.aiIR(t);
  if (S.phase === 'pre' || S.phase === 'week' || S.phase === 'playoffs' || final) {
    let l = G.act(t); const max = 53; while (l.length > max) { const c = {}; l.forEach(p => c[p.pos] = (c[p.pos] || 0) + 1); const k = l.filter(p => c[p.pos] > MINP[p.pos] && !G.pkOn(p) && !(p.dy === S.year && p.dr <= 3)).sort((a, b) => (a.ovr + (a.pot - a.ovr) * .35 + (IDEAL[a.pos] - c[a.pos]) * 1.6 + G.deadSum(a) / 900) - (b.ovr + (b.pot - b.ovr) * .35 + (IDEAL[b.pos] - c[b.pos]) * 1.6 + G.deadSum(b) / 900))[0]; if (!k) break; G.cut(k, false, true); if (!(t === G.ut() && G.waive(k, t)) && G.age(k) <= 24 && k.ovr < 70 && S.PS[t].length < PS_MAX && G.psVetOk(k, t)) G.toPS(k, t); l = G.act(t); }
  }
  for (const pos of POS) { let n = G.act(t).filter(p => p.pos === pos).length; while (n < MINP[pos] && S.R[t].length < 90) { const up = G.pss(t).filter(p => p.pos === pos).sort((a, b) => b.ovr - a.ovr)[0], fa = G.cheap(pos, t)[0]; const p = up && (!fa || up.ovr >= fa.ovr - 2) ? up : fa; if (!p) { const q = G.mkFill(pos); G.place(q, t); q.con = G.minCon(q); } else { G.place(p, t); p.con = G.minCon(p); } n++; } }
  if (final || S.phase === 'week' || S.phase === 'pre') { let g = 0; while (G.nAct(t) < 53 && g++ < 30) { const c = {}; G.act(t).forEach(p => c[p.pos] = (c[p.pos] || 0) + 1); const p = POS.flatMap(x => c[x] < IDEAL[x] + 1 ? G.cheap(x, t).slice(0, 1) : []).sort((a, b) => b.ovr - a.ovr)[0]; if (!p) break; G.place(p, t); p.con = G.minCon(p); } while (G.nAct(t) > 53 && t !== G.ut()) { const p = G.act(t).sort((a, b) => G.pkOn(a) - G.pkOn(b) || a.ovr - b.ovr)[0]; G.cut(p, false, true); } }
  G.auto(t);
};
// AI practice squads come down to 16 when rosters come down to 53. The user's own is left to him.
G.trimPS = t => { if (!G.ai(t)) return; const v = p => p.ovr + (p.pot - p.ovr) * .35; G.pss(t).sort((a, b) => v(b) - v(a))
    .slice(PS_MAX).forEach(p => G.cut(p, false, true)); };
// AI teams keep practice squads full, one player at a time in turn so nobody is left short: young players first, veterans in the last few spots, undrafted camp players if the market runs dry
G.fillPS = weekly => {
  const ts = G.shuffle(Object.keys(S.T).filter(t => weekly && t === G.ut() ? S.U.mode === 'coach' || !!S.auto : G.ai(t))).filter(t => S.PS[t].length < PS_MAX); if (!ts.length) return; const all = G.fap().filter(p => p.ovr < 70 && !p.inj && p.pos !== 'K' && p.pos !== 'P'), yg = all.filter(G.yng), old = all.filter(p => !G.yng(p)), skill = POS.filter(x => x !== 'K' && x !== 'P');
  for (let n = 0; n < PS_MAX; n++) for (const t of ts) { if (S.PS[t].length >= PS_MAX) continue; const v = G.psVets(t) < PS_VET, wantVet = v && old.length && S.PS[t].length >= PS_MAX - 5 && old[0].ovr > (yg[0] ? yg[0].ovr + (yg[0].pot - yg[0].ovr) * .3 : 0), p = (wantVet && old.shift()) || yg.shift() || (v && old.shift()) || G.mkFill(G.pick(skill)); G.toPS(p, t); }
};
// ---------- signing players off other teams' practice squads ----------
// Straight to the 53, never to another practice squad. He holds that spot for three weeks. Not from the team you play next.
G.pkOn = p => !!(p.pk && S.T[p.t] && !p.ps && p.pk[0] === S.year && S.phase === 'week' && S.week <= p.pk[1]);
G.nextOpp = t => { if (S.phase === 'playoffs') { const g = (S.pg || []).find(x => !x.done && (x.a === t || x.h === t)); return g ? (g.a === t ? g.h : g.a) : ''; } let g = G.gameOf(t); if (g && g.done) g = G.gameOf(t, S.week + 1); return g ? (g.a === t ? g.h : g.a) : ''; };
G.psTake = (p, t) => { const from = p.t; G.place(p, t); p.con = G.minCon(p); p.pk = [S.year, S.week + 2]; p.mor = 64; p.tru = 58; if (from === S.U.team) { const z = { i: p.i, n: p.n, pos: p.pos, ovr: p.ovr, t, y: S.year, w: S.week }; (S.psL = S.psL || []).push(z); S.psH = [z, ...(S.psH || [])].slice(0, 12); } if (G.ai(t)) { G.wvRoom(t, [p.i]); } G.auto(t, t === G.ut()); if (p.ovr >= 70 || [t, from].includes(S.U.team)) G.news(`${S.T[t].nick} sign ${p.pos} ${p.n} off the ${S.T[from].nick} practice squad.`, from === S.U.team ? 'Your team' : 'Transactions', from === S.U.team ? 1 : 0); };
G.psNo = (p, t) => { if (!p.ps || !S.T[p.t] || p.t === t || !['week', 'playoffs'].includes(S.phase)) return 'He cannot be signed right now.'; if (G.nextOpp(t) === p.t) return `You play the ${S.T[p.t].nick} next, so you cannot sign anyone off their practice squad this week.`; if (G.minSal(p.ex) * (1 - G.paid(S.year)) - G.space(t) > G.clear(t)) return 'You do not have the cap room, even for the minimum.'; return ''; };
// The user signs one. Now and then his team moves him up to its own 53 to keep him, which is settled once per player and week.
G.psSign = p => {
  const u = G.ut(), from = p.t, no = G.psNo(p, u); if (no) return { no }; const l = G.act(from).filter(q => q.pos === p.pos && !q.inj).sort((a, b) => b.ovr - a.ovr), up = p.ovr - (l[IDEAL[p.pos] - 1]?.ovr ?? 50), roll = ((p.i * 7919 + S.week * 104729 + S.year * 31) % 1000) / 1000;
  if (roll < clamp(.12 + up * .04 + (p.pot - 74) * .01, .05, .5)) { G.place(p, from); p.con = G.minCon(p); G.wvRoom(from, [p.i]); return { lost: 1, m: `The ${S.T[from].nick} moved ${p.n} up to their own 53 to keep him.` }; }
  G.psTake(p, u); G.log('sign', p, u, { apy: G.hit(p), yrs: 1, mv: G.mv(p) }); return { ok: 1, m: `${p.n} is on your 53. He holds that spot through week ${S.week + 2}.` };
};
// Other teams do it about three times a week across the league (47 to 68 a season, 2021 to 2025), mostly to cover injuries.
G.psRaid = () => {
  S.psAsk = null; let n = 0; for (let i = 0; i < 6; i++) n += G.r() < .55 ? 1 : 0; const ts = G.shuffle(Object.keys(S.T).filter(t => G.ai(t))), all = Object.keys(S.T).flatMap(t => G.pss(t)).filter(p => !p.inj && p.pos !== 'K' && p.pos !== 'P'), c = [];
  for (const t of ts) { const opp = G.nextOpp(t), h = {}; for (const pos of POS) h[pos] = G.act(t).filter(q => q.pos === pos && !q.inj).sort((a, b) => b.ovr - a.ovr); if (G.space(t) < 700) continue; let b = null; for (const p of all) { if (p.t === t || p.t === opp) continue; const l = h[p.pos], short = Math.max(0, IDEAL[p.pos] - l.length), up = p.ovr - (l[IDEAL[p.pos] - 1]?.ovr ?? 58); if (up <= 0) continue; const s = Math.min(up, 8) + short * 4 + (G.age(p) < 25 ? Math.max(0, p.pot - 72) * .5 : 0) + G.r() * 6; if (!b || s > b.s) b = { p, t, s }; } if (b) c.push(b); }
  for (const x of c.sort((a, b) => b.s + G.r() * 8 - a.s - G.r() * 8)) { if (n <= 0) break; if (!x.p.ps) continue; if (x.p.t === G.ut() && G.gm()) { if (!S.psAsk) { S.psAsk = { i: x.p.i, t: x.t }; n--; } continue; } G.psTake(x.p, x.t); n--; }
};
// one of the user's players has an offer: it lands on the desk, and he can only keep him by moving him up
G.psOut = u => { const v = q => q.ovr + (q.pot - q.ovr) * .35 + G.deadSum(q) / 900, c = {}; const l = G.act(u); l.forEach(q => c[q.pos] = (c[q.pos] || 0) + 1); return l.filter(q => !G.pkOn(q) && c[q.pos] > MINP[q.pos]).sort((a, b) => v(a) - v(b))[0]; };
G.psEv = () => {
  const a = S.psAsk, u = G.ut(), p = a && S.P[a.i]; S.psAsk = null; if (!p || !p.ps || p.t !== u || !G.gm()) return null; const x = G.nAct(u) >= 53 ? G.psOut(u) : null, T = S.T[a.t];
  return { id: '_ps', pi: p.i, co: 0, by: a.t, cut: x ? x.i : 0, t: `The ${T.nick} want ${p.n}`, x: `They will sign him off your practice squad and put him on their 53. The only way to keep him is to give him a spot on yours.${x ? ' You are at 53, so someone would have to go.' : ''}`, o: [x ? 'Move him up and choose who goes' : 'Move him up to the 53', 'Let him go'], sc: 'phone', cat: 'roster' };
};
// desk items can be settled from another page: close the ones about a player who already moved, and keep the practice squad one matched to the roster as it stands
// saves from before clauses existed: other teams' stars get the ones they would have asked for, once
G.clFix = () => { if (S.clf) return; S.clf = 1; const nt = ['Will Anderson Jr.', 'Justin Herbert', 'Deshaun Watson'], ng = ['Lamar Jackson', 'Dak Prescott']; for (const p of G.all()) { if (!S.T[p.t] || !p.con || p.con.tp !== 'vet') continue; if (nt.includes(p.n) && p.con.s <= 2026) p.con.ntc = 1; if (ng.includes(p.n) && p.con.s <= 2025) p.con.ntag = 1; if (p.t === S.U.team || p.con.s <= 2026) continue; const w = G.clWant(p); if (w.ntc) p.con.ntc = 1; if (w.ntag) p.con.ntag = 1; } };
G.deskFix = () => {
  const u = G.ut(); if (!u) return; if (S.phase === 'playoffs' && S.pr === 3 && S.pg[0] && !S.pg[0].done) G.sbRest(); const full = G.nAct(u) >= 53;
  for (const e of S.inbox || []) { if (e.done || !e.pi || e.co) continue; const p = S.P[e.pi], end = (x, k) => { e.done = 1; e.auto = 1; e.k = k; e.res = { x, d: [] }; }, nm = p ? p.n : 'He';
    if (e.id === '_ps') { if (p && p.t === u && p.ps) { e.x = e.x.replace(/ You are at 53, so .*$/, '') + (full ? ' You are at 53, so someone would have to go.' : ''); e.o[0] = full ? 'Move him up and choose who goes' : 'Move him up to the 53'; if (!full) e.cut = 0; continue; }
      S.psL = (S.psL || []).filter(z => z.i !== e.pi); if (p && p.t === u) { p.mor = clamp(p.mor + 12, 0, 100); end(`You already moved ${nm} up to your 53, so he turned the ${S.T[e.by].nick} down.`, 0); } else end(`${nm} is no longer on your practice squad, so there is nothing to answer.`, 1); }
    else if ((!p || p.t !== u) && (EVENTS.find(z => z.id === e.id) || {}).subj !== 'wire') end(`${nm} is no longer on your team, so this one is settled.`, 0);
    else if (e.id === 'injury_report' && (p.ir || !p.inj)) end(p.ir ? `${nm} is on injured reserve, so everyone already knows he is out.` : `${nm} is healthy again, so there is nothing to report.`, 0);
    else if (/^fb_injury_return/.test(e.id) && (!p.inj || G.backAt(p).over)) end(p.inj ? `${nm} is out for the season, so there is no return to plan.` : `${nm} is healthy again, so this one is settled.`, 0); }
};
G.psAns = (e, k) => {
  const u = G.ut(), p = S.P[e.pi]; if (!p || !p.ps || p.t !== u) return { x: 'He is no longer on your practice squad, so there is nothing to answer.', d: [] };
  if (!k) { let gone = ''; let dn = 0; if (G.nAct(u) >= 53) { const q = S.P[e.cut], x = q && q.t === u && !q.ps && !q.ir ? q : G.psOut(u); if (x && e.ir === x.i) { G.toIR(x); gone = ` ${x.n} goes on injured reserve.`; } else if (x) { G.cut(x); const o = G.waive(x, u); if (!o && e.dn === x.i) dn = x; gone = dn ? ` ${x.n} takes his spot on the practice squad.` : ` You released ${x.n}${o ? `, and the ${S.T[o].nick} claimed him` : ''}.`; } } G.place(p, u); if (dn) G.toPS(dn, u); p.con = G.minCon(p); p.mor = clamp(p.mor + 12, 0, 100); G.auto(u, true); return { x: `${p.n} turns them down and joins your 53.${gone}`, d: [] }; }
  G.psTake(p, e.by); return { x: `${p.n} packs his bag and joins the ${S.T[e.by].nick}. You have an open practice squad spot.`, d: [] };
};
// Undrafted rookies beyond the draft board: most are camp bodies, a few turn into players
const UDFA = 200;
G.moreUDFA = () => { for (let i = 0; i < UDFA; i++) { const pos = G.wpick(POS, x => IDEAL[x]), pot = clamp(Math.round(62 + Math.abs(G.nrm(0, 5)) + (G.r() < .04 ? G.ri(5, 11) : 0)), 58, 82), age = G.wpick([21, 22, 23, 24], a => [1, 4, 5, 2][a - 21]); G.mkPlayer(pos, clamp(Math.round(pot - G.nrm(8, 2.5)), 48, 66), pot, age, { dy: S.year }); } };
// free agents who would really play for the minimum (and were not just cut by this team)
G.cheap = (pos, t) => G.fap(pos).filter(p => p.ovr < 77 && G.ask(p, t).apy < G.minSal(p.ex) * 1.9 && !(p.cb && p.cb[0] === t && p.cb[1] === S.year));
// better free agents left over: teams with need and money sign them at their price
G.aiSignings = () => { const l = G.fap().filter(p => p.ovr >= 73).slice(0, 30); for (const p of l) { const ts = Object.keys(S.T).filter(t => G.ai(t) && !(p.cb && p.cb[0] === t && p.cb[1] === S.year)).map(t => { const q = G.ros(t).filter(z => z.pos === p.pos).sort((a, b) => b.ovr - a.ovr), s = q[STARTERS[p.pos] - 1]; return { t, up: p.ovr - (s ? s.ovr : 58), sp: G.budget(t) }; }).filter(x => x.up > -1 && x.sp > 0).sort((a, b) => b.up - a.up); for (const x of ts.slice(0, 4)) { const a = G.ask(p, x.t), c = G.makeCon(p, 1, a.apy, { gtd: .3, bonus: .1 }); if (c.y[0][1] + c.y[0][2] > x.sp || G.r() > .7) continue; G.sign(p, x.t, c); if (p.ovr >= 80) G.news(`${G.full(x.t)} sign ${p.pos} ${p.n} for one year, ${G.money(a.apy)}.`, 'Signing'); G.fixRoster(x.t); break; } } };
// Ten of the 16 practice squad spots need players with two accrued seasons or less, so every position keeps some on the market. Topped up once a week.
const YG = { QB: 5, RB: 10, WR: 14, TE: 9, OT: 11, OG: 11, C: 6, EDGE: 11, DT: 11, LB: 12, CB: 13, S: 11 };
G.youngFill = () => {
  const k = S.year + S.phase + S.week; if (S.yf === k || !['pre', 'week', 'playoffs'].includes(S.phase)) return; S.yf = k; const n = {}; for (const p of G.fap()) if (G.yng(p) && p.ovr < 72 && !p.inj) n[p.pos] = (n[p.pos] || 0) + 1;
  for (const pos in YG) for (let i = n[pos] || 0; i < YG[pos]; i++) { const ex = G.ri(0, 2), o = clamp(Math.round(G.nrm(59.5, 2)), 55, 65); G.mkPlayer(pos, o, clamp(o + Math.round(Math.abs(G.nrm(3, 4))), o, 76), 22 + ex + G.ri(0, 1), { ex, dy: S.year - ex }); }
};
G.mkFill = pos => G.mkPlayer(pos, G.ri(54, 60), G.ri(58, 64), G.ri(23, 26));

// ---------- player creation ----------
const nmPool = x => { const n = [], c = []; let w = 1, t = 0; for (const z of x.split(' ')) if (z > '0' && z < ':') w = +z; else { n.push(z); c.push(t += w); } return () => { const u = G.r() * t; let a = 0, b = c.length - 1; while (a < b) { const m = a + b >> 1; if (c[m] > u) b = m; else a = m + 1; } return n[a]; }; };
// a name nobody in this career has, and a last name no other made-up player is using if one can be found quickly. Now and then a double last name or a Jr.
G.nameGen = coach => {
  const M = G._nm = G._nm || { l: nmPool(NAMES.last), f: nmPool(NAMES.first), c: nmPool(NAMES.coach) };
  if (G._nmS !== S.P) { G._nmS = S.P; G._used = new Set(DATA.players.map(p => p.n)); G._usedL = new Set(); for (const p of [...Object.values(S.P), ...Object.values(S.C)]) { G._used.add(p.n); if (p.gen) G._usedL.add(G.last(p.n)); } }
  let n = '', l = ''; for (let i = 0; i < 40; i++) { l = M.l(); if (!coach && G.r() < .025) { const b = M.l(); if (b !== l && l.length + b.length < 15) l += '-' + b; } n = (coach ? M.c() : M.f()) + ' ' + l; if (!G._used.has(n) && (i > 11 || !G._usedL.has(l))) break; }
  G._used.add(n); G._usedL.add(l); return coach ? n : n + (G.r() < .035 ? G.r() < .72 ? ' Jr.' : G.r() < .8 ? ' III' : ' II' : '');
};
const COL = ['Alabama', 'Georgia', 'Ohio State', 'Michigan', 'Texas', 'LSU', 'Oregon', 'Penn State', 'Notre Dame', 'Clemson', 'Florida State', 'Tennessee', 'Oklahoma', 'USC', 'Miami', 'Florida', 'Texas A&M', 'Auburn', 'Ole Miss', 'Washington', 'Iowa', 'Wisconsin', 'Utah', 'South Carolina', 'Missouri', 'Kentucky', 'Louisville', 'North Carolina', 'TCU', 'Kansas State', 'Arizona State', 'Indiana', 'Virginia Tech', 'Pittsburgh', 'Boise State', 'SMU', 'Memphis', 'Toledo', 'Tulane', 'James Madison', 'North Dakota State', 'South Dakota State', 'Montana', 'Western Kentucky', 'Laval', 'Montréal', "St. Francis Xavier"];
const BODY = { QB: [75, 218], RB: [70, 212], WR: [73, 198], TE: [77, 250], OT: [78, 314], OG: [76, 315], C: [75, 305], EDGE: [76, 258], DT: [75, 306], LB: [73, 232], CB: [71.5, 192], S: [72.5, 203], K: [72, 190], P: [74, 208] };
G.mkSkills = (pos, ovr) => { const n = G.skn(pos).length, o = []; for (let i = 0; i < n; i++) o.push(G.nrm(0, 5)); const m = avg(o); const r = o.map(x => clamp(Math.round(ovr + x - m), 38, 99)); while (r.length < 6) r.push(0); return r; };
G.mkPlayer = (pos, ovr, pot, age, o = {}) => { const i = ++S.nid, b = BODY[pos]; const p = { i, n: G.nameGen(), pos, t: 'FA', b: `${S.year - age}-0${G.ri(1, 9)}-1${G.ri(0, 9)}`, ht: Math.round(G.nrm(b[0], 1.4)), wt: Math.round(G.nrm(b[1], b[1] * .03)), col: G.wpick(COL, c => COL.indexOf(c) > 43 ? .35 : 48 - COL.indexOf(c) * .9), ex: 0, j: G.ri(1, 99), ovr: Math.round(ovr), pot: Math.max(Math.round(pot), Math.round(ovr)), sk: G.mkSkills(pos, ovr), con: null, h: [], gen: 1, ...o }; G.initP(p); S.P[i] = p; return p; };
G.initP = p => { p.mor = G.ri(52, 72); p.tru = G.ri(48, 62); p.form = 0; p.formW = 0; p.inj = 0; p.tr = G.shuffle(TRAITS.slice()).filter(t => !(t === 'Mentor' && G.age(p) < 29) && !(t === 'Raw' && G.age(p) > 25) && !(t === 'Ring chaser' && G.age(p) < 29)).slice(0, G.r() < .5 ? 1 : 2); p.st = {}; p.car = p.car || []; p.hon = p.hon || []; };

// ---------- weekly ----------
G.simWeek = gs => { for (const x of gs) { if (x.done) continue; const g = G.newGame(x.a, x.h); g.fin(); G.recordGame(x, g); } };
G.recordGame = (x, g) => { x.done = 1; x.as = g.sc[x.a]; x.hs = g.sc[x.h]; G.settle(g); G.trdWk([x.a, x.h]); const m = Math.abs(x.as - x.hs); if (!g.pl) { const w = x.as > x.hs ? x.a : x.h, l = w === x.a ? x.h : x.a; if (S.pw && S.pw[w] - S.pw[l] > 18 && m > 0) G.news(`${S.T[w].nick} stun the ${S.T[l].nick} ${Math.max(x.as, x.hs)}-${Math.min(x.as, x.hs)}.`, 'Results'); } for (const h of g.hurt) { const p = S.P[h.i]; if (p && h.wk && (h.wk >= 6 && p.ovr >= 80 || p.ovr >= 88)) G.news(`${p.n} (${p.pos}, ${S.T[h.t].nick}) out ${h.wk >= 18 ? 'for the season' : `about ${h.wk} week${h.wk > 1 ? 's' : ''}`} with ${G.injA(h.ij || 'injury')}.`, 'Injury', p.ovr >= 90 ? 1 : 0); } };
G.tick = () => { for (const p of G.all()) { if (p.inj > 0 && !--p.inj) delete p.ij; if (p.formW > 0 && --p.formW === 0) p.form = 0; } };

// ---------- season end: awards, records, retirements ----------
// AFC and NFC players of the week. The weights come from matching every real winner from 2022 to 2026 with his stat line that day: wins matter most, then big yardage, scores, sacks and takeaways, nudged so quarterbacks and interceptions win as often as in real life. A little noise, because voters are not a formula.
const POWO = (s, q, d) => (s.py || 0) * .0188 + (s.pt || 0) * 1.34 - (s.pi || 0) * 1.64 + (s.ry || 0) * .043 + (s.rt || 0) * 1.19 + (s.rey || 0) * .0393 + (s.ret || 0) * 1.54 - (q ? 2 : 0) + (d > 0 ? 5.18 : 0), POWD = (s, d, al) => (s.sk || 0) * 2.3 + (s.in || 0) * 1.9 + (s.dtd || 0) * 3.25 + (s.ff || 0) * 1.45 + (s.pd || 0) * .75 + (s.tk || 0) * .31 + (d > 0 ? 4.5 : 0) - al * .03;
G.potw = () => {
  if (!S.potw || S.potw.y !== S.year) S.potw = { y: S.year, l: [] }; if (S.potw.l.some(x => x.w === S.week)) return; const r = { w: S.week };
  for (const c of ['AFC', 'NFC']) { const b = [null, null], v = [-1e9, -1e9]; for (const x of S.sched) { if (x.w !== S.week || !x.done) continue; for (const [t, d, al] of [[x.a, x.as - x.hs, x.hs], [x.h, x.hs - x.as, x.as]]) { if (S.T[t].conf !== c) continue; for (const p of G.ros(t).concat(G.irs(t), G.pss(t))) { if (!p.gs || p.pos === 'K' || p.pos === 'P') continue; const k = DEFP.includes(p.pos) ? 1 : 0, z = (k ? POWD(p.gs, d, al) : POWO(p.gs, p.pos === 'QB', d)) - Math.log(-Math.log(G.r() || .5)) * .5; if (z > v[k]) { v[k] = z; b[k] = p; } } } }
    r[c] = b.map((p, k) => { if (!p) return null; const n = `${c} ${k ? 'Defensive' : 'Offensive'} Player of the Week`, s = G.statline(p.gs, p.pos) + (p.gs.dtd ? `, ${p.gs.dtd > 1 ? p.gs.dtd + ' TDs' : 'TD'}` : ''); p.hon.push([S.year, n]); if (p.t === S.U.team) G.news(`${p.n} is the ${n}: ${s}.`, 'Your team', 1); return [p.i, p.n, p.pos, p.t, s]; }); }
  S.potw.l.push(r);
};
// Super Bowl MVP, always from the winning team. Position leanings match the real winners since 2001: quarterbacks six times in ten, then receivers, defenders and the odd running back.
G.sbMvp = (w, al) => { let b = null, v = -1e9; for (const p of G.ros(w)) { const s = p.gs; if (!s || p.pos === 'K' || p.pos === 'P') continue; const d = DEFP.includes(p.pos), z = (d ? POWD(s, 0, al) - .2 : POWO(s, 0, 0) + (p.pos === 'QB' ? 0 : p.pos === 'RB' ? -1 : .7)) + (s.rtd || 0) * 3 - Math.log(-Math.log(G.r() || .5)) * .8; if (z > v) { v = z; b = p; } } return b ? [b.i, b.n, b.pos, G.statline(b.gs, b.pos) + (b.gs.dtd ? `, ${b.gs.dtd > 1 ? b.gs.dtd + ' TDs' : 'TD'}` : '')] : null; };
G.awards = () => {
  const act = G.all().filter(p => p.t !== 'FA' && p.t !== 'RET' && p.st && p.st.g), W = p => G.pct(S.T[p.t]); const out = {}; const q = p => (p.st.py || 0) / 25 + (p.st.pt || 0) * 4.2 - (p.st.pi || 0) * 4.5 + (p.st.ry || 0) / 11 + (p.st.rt || 0) * 5;
  const sk = p => (p.st.ry || 0) / 10 + (p.st.rey || 0) / 10 + ((p.st.rt || 0) + (p.st.ret || 0)) * 5, df = p => (p.st.sk || 0) * 5.2 + (p.st.in || 0) * 8.5 + (p.st.pd || 0) * 1.6 + (p.st.ff || 0) * 3.4 + (p.st.tk || 0) * .42 + (p.st.dtd || 0) * 6 + (p.ovr - 80) * .9, b = (l, f) => l.slice().sort((x, y) => f(y) - f(x))[0];
  const Q = act.filter(p => p.pos === 'QB'), K = act.filter(p => ['RB', 'WR', 'TE'].includes(p.pos)), D = act.filter(p => DEFP.includes(p.pos));
  const mvq = b(Q, p => q(p) * (.55 + W(p) * .75)), mvs = b(K, sk); out.MVP = mvs && sk(mvs) > 345 && G.r() < .5 ? mvs : mvq; out['Offensive player of the year'] = mvs; out['Defensive player of the year'] = b(D, df); const rk = p => p.ex === 0 && p.st.g > 5; const or = act.filter(p => rk(p) && OFFP.includes(p.pos)); out['Offensive rookie of the year'] = b(or.filter(p => !['OT', 'OG', 'C'].includes(p.pos)), p => p.pos === 'QB' ? q(p) * .62 : sk(p)); out['Defensive rookie of the year'] = b(D.filter(rk), df);
  const ap = []; const best = (pos, n, f) => act.filter(p => p.pos === pos && (p.st.gs || 0) >= 9).sort((x, y) => f(y) - f(x)).slice(0, n).forEach(p => ap.push(p)); best('QB', 1, p => q(p) * (.55 + W(p) * .75)); best('RB', 1, sk); best('WR', 3, sk); best('TE', 1, sk); for (const [k, n] of [['OT', 2], ['OG', 2], ['C', 1]]) best(k, n, p => p.ovr + G.nrm(0, 1.2)); best('EDGE', 2, df); best('DT', 2, df); best('LB', 2, df); best('CB', 2, p => df(p) + p.ovr); best('S', 2, p => df(p) + p.ovr); best('K', 1, p => (p.st.fgm || 0) * 3 - ((p.st.fga || 0) - (p.st.fgm || 0)) * 5);
  for (const k in out) if (out[k]) { out[k].hon.push([S.year, k]); } for (const p of ap) p.hon.push([S.year, 'All-Pro']);
  const L = {}; for (const [k, n] of [['py', 'Passing yards'], ['pt', 'Passing TDs'], ['ry', 'Rushing yards'], ['rey', 'Receiving yards'], ['ret', 'Receiving TDs'], ['sk', 'Sacks'], ['in', 'Interceptions']]) { const p = act.slice().sort((x, y) => (y.st[k] || 0) - (x.st[k] || 0))[0]; if (p) { L[n] = [p.n, p.t, p.st[k] || 0, p.i]; const r = S.recs[n]; if (!r || p.st[k] > r.v) { if (r && S.year > START) G.news(`${p.n} sets a single-season record since 2026: ${p.st[k]} ${n.toLowerCase()}.`, 'Record', 1); S.recs[n] = { v: p.st[k], n: p.n, t: p.t, y: S.year }; } } }
  const r = {}; for (const k in out) if (out[k]) r[k] = [out[k].n, out[k].t, out[k].i, G.statline(out[k].st, out[k].pos)]; return { aw: r, ap: ap.map(p => [p.n, p.pos, p.t, p.i]), lead: L };
};
// the season whose numbers are on show: this one while it is played, then the last one until training camp, when the slate is wiped
G.statY = () => ['week', 'playoffs'].includes(S.phase) ? S.year : ['end', 'staff', 'resign', 'fa', 'scout', 'draft', 'legacy'].includes(S.phase) && S.champs.length ? S.champs[S.champs.length - 1][0] : 0;
G.seasonOf = p => { const y = G.statY(); if (!y) return null; if (p.st && p.st.g) return { t: p.t, st: p.st }; const c = (p.car || [])[(p.car || []).length - 1]; return c && c[0] === y && !['week', 'playoffs'].includes(S.phase) ? { t: c[1], st: c[3] } : null; };
G.closeStats = () => { S.lts = { y: S.year, l: Object.fromEntries(Object.keys(S.T).map(t => [t, { pf: S.T[t].pf, pa: S.T[t].pa, ss: { ...S.T[t].ss } }])) }; for (const p of G.all()) { if (p.st && p.st.g) { p.car.push([S.year, p.t, p.ovr, p.st]); } p.st = {}; p.pst = {}; } };
G.legacy = p => { let v = 0; for (const h of p.hon) v += h[1] === 'MVP' ? 22 : h[1] === 'All-Pro' ? 11 : h[1].includes('player of the year') ? 13 : h[1] === 'Super Bowl MVP' ? 9 : h[1] === 'Champion' ? 3 : h[1].endsWith('of the Week') ? .4 : 2; const pk = Math.max(p.ovr, ...p.car.map(c => c[2]), ...(p.h || []).map(() => 0)); return v + Math.max(0, pk - 84) * 2.2 + p.car.filter(c => c[2] >= 82).length * 2.4 + Math.max(0, p.ex - 5) * .6; };
G.retirements = () => {
  S.lr = { y: S.year, l: [] }; const out = []; for (const p of G.all()) { if (p.t === 'RET') continue; const a = G.age(p), pk = PEAK[p.pos]; let c = a <= pk + 1 ? 0 : (a - pk - 1) * .09 + (p.ovr < 74 ? .16 : 0) - (p.ovr > 85 ? .12 : 0); if (p.t === 'FA' && S.year > START) c += p.ovr < 68 ? .45 : .15; if (p.inj > 22 && a > 31) c += .15; if (p.t !== 'FA' && a < 30) c = 0; if (p.t === 'FA' && a <= 23) c = .12; if (G.r() < c) { const L = G.legacy(p); if (S.T[p.t] && p.ovr >= 78) { G.news(`${p.n} (${p.pos}, ${S.T[p.t].nick}) retires after ${p.ex + 1} seasons.`, 'Retirement', L > 40 ? 1 : 0); out.push(p.n); if (p.t === G.ut()) { S.U.retd = (S.U.retd || []); S.U.retd.push(p.n); } } const t = p.t; if (S.T[t] && p.con) { const d = G.deadTrade(p, S.year + 1); G.addDead(t, S.year + 1, d); } G.retire(p); if (L >= 46) S.hof.push({ n: p.n, pos: p.pos, y: S.year, L: Math.round(L), hon: G.honSum(p), t: t, mine: S.U.coached && S.U.coached[p.i] ? 1 : 0 }); if (!(L >= 30)) { const c = p.car[p.car.length - 1]; if (c && c[0] === S.year) S.lr.l.push([p.i, p.n, p.pos, c[1], c[3]]); delete S.P[p.i]; } else { p.h = []; } } }
  return out;
};
G.honSum = p => { const o = {}; for (const h of p.hon) o[h[1]] = (o[h[1]] || 0) + 1; return Object.keys(o).map(k => o[k] > 1 ? `${o[k]}x ${k}` : k).join(', '); };

// ---------- development (training camp) ----------
G.bump = (p, d) => { const o = p.ovr; p.ovr = clamp(Math.round(p.ovr + d), 40, 99); const k = p.ovr - o; if (!k) return 0; const ph = PHYS[p.pos], old = G.age(p) > 27; p.sk = p.sk.map((s, i) => i >= G.skn(p.pos).length ? s : clamp(Math.round(s + k * (old && k < 0 ? (ph.includes(i) ? 1.5 : .8) : ph.includes(i) ? .6 : 1.1) + G.nrm(0, .8)), 35, 99)); if (p.pot < p.ovr) p.pot = p.ovr; return k; };
// Average change a year for veterans, at 28-29, 30-31, 32-33 and 34 up, then a bit more each year past 36. From 13 years of published ratings (2014 to 2026).
const AGEF = { QB: [-.7, -.8, -1.1, -1.2], RB: [-2.0, -3.0, -3.1, -3.1], WR: [.25, -.75, -1.0, -1.5], TE: [.2, -.1, -1.0, -1.4], OT: [.7, .5, -.3, -.6], OG: [.7, .5, -.3, -.6], C: [.7, .5, -.3, -.6], EDGE: [.5, .15, -.4, -1.1], DT: [.5, .15, -.3, -1.0], LB: [.25, -.55, -.4, -.9], CB: [-.25, -1.1, -1.2, -1.5], S: [0, -.7, -.8, -1.2], K: [.45, .45, .35, .25], P: [.45, .45, .35, .25] };
// The same check for young players, up to 23, at 24-25 and at 26-27: quarterbacks and running backs level off sooner than the rest, linemen start slower and hold longer.
const YNGF = { QB: [-1.8, -2.8, -2.9], RB: [-.6, -2.1, -2.7], WR: [0, .2, .6], TE: [0, .3, .5], OT: [-1.1, .1, .6], OG: [-1.1, .1, .6], C: [-1.1, .1, .6], EDGE: [-.3, .2, .6], DT: [-.3, .2, .6], LB: [-.2, -.2, -.1], CB: [-.3, -.6, -.1], S: [-.3, -.4, 0], K: [0, 0, 0], P: [0, 0, 0] };
// How far a player lands from the average. Real ratings swing by 3 to 4 points a year at every age, with the odd breakout or collapse. A quarter of last year's surprise fades, and stars drift back toward the pack while backups creep up.
G.swing = p => { if (p.ex === 0 && p.dy === S.year) return G.nrm(0, 1.1); const rel = p.ovr - S.base[p.pos], k = p.pos === 'K' || p.pos === 'P' ? .55 : rel > 10 ? .8 : 1, z = G.nrm(0, G.r() < .1 ? 5.2 : 2.7) * k, d = z - (p.dz || 0) * .25 - clamp(rel, -12, 6) * (G.age(p) > 27 ? .06 : G.age(p) > 25 ? .02 : 0); p.dz = Math.round(z * 10) / 10; return d; };
G.develop = () => {
  const rep = []; for (const p of G.all()) {
    if (p.t === 'RET') continue; const a = G.age(p), me = p.t === G.ut(), T = S.T[p.t], hc = T && (me ? S.U.at : S.C[T.hc]), last = p.car.length ? p.car[p.car.length - 1] : null, gs = last && last[0] === S.year - 1 ? last[3].gs || 0 : 0; const cd = T && S.C[OFFP.includes(p.pos) ? T.oc : T.dc], hd = hc ? hc.dev : 60, teach = cd ? hd * .6 + cd.dev * .4 : hd; let dv = 1 + (teach - 65) * .012 + (gs >= 8 ? .2 : gs ? 0 : p.ex > 0 ? -.2 : 0) + (p.tr.includes('Film junkie') ? .12 : 0); if (me) dv += (S.U.m.culture - 55) * .006 + (S.U.devAll || 0) * .05 + (S.U.m.staff - 55) * .003;
    let d = 0; if (a <= 27) { if (a <= 25) p.pot = clamp(p.pot + Math.round(G.nrm(0, 1.7)), p.ovr, 99); const z = G.r(); if (a <= 25 && z < .045) p.pot = clamp(p.pot + G.ri(4, 8), p.ovr, 99); else if (a <= 25 && z > .955) p.pot = Math.max(p.ovr, p.pot - G.ri(4, 8)); d = (p.pot - p.ovr) * (a <= 23 ? .38 : a <= 25 ? .4 : .36) * dv * (p.ex === 0 && p.dy === S.year ? .3 : 1) + (a >= 26 ? .3 + YNGF[p.pos][2] : YNGF[p.pos][a >= 24 ? 1 : 0] * (p.ex === 0 && p.dy === S.year ? 0 : 1)) + G.swing(p); } else d = AGEF[p.pos][a < 30 ? 0 : a < 32 ? 1 : a < 34 ? 2 : 3] - Math.max(0, a - 36) * .3 + (dv - 1) * .9 + G.swing(p);
    if (a > 27) p.pot = p.ovr; const k = G.bump(p, clamp(d, -11, 11)); if (a > 27) p.pot = p.ovr; if (me && !p.ps) rep.push({ i: p.i, k });
  }
  for (const pos of POS) { const n = STARTERS[pos] * 32, l = G.all().filter(p => p.pos === pos && S.T[p.t]).sort((a, b) => b.ovr - a.ovr); const m = avg(l.slice(0, n), p => p.ovr), df = clamp(S.base[pos] - m, -3, 3); if (Math.abs(df) > .2) for (const p of l) { const w = df > 0 ? 1 : p.ovr >= 88 ? .15 : p.ovr >= 84 ? .6 : 1, z = Math.abs(df) * w, k = Math.sign(df) * (Math.floor(z) + (G.r() < z % 1 ? 1 : 0)); if (k) { p.ovr = clamp(p.ovr + k, 45, 99); p.pot = clamp(Math.max(p.pot + k, p.ovr), 45, 99); } } }
  S.campRep = rep.sort((a, b) => b.k - a.k); return rep;
};
G.baseline = () => { const o = {}; for (const pos of POS) { const l = G.all().filter(p => p.pos === pos && S.T[p.t]).sort((a, b) => b.ovr - a.ovr); o[pos] = avg(l.slice(0, STARTERS[pos] * 32), p => p.ovr); } return o; };

// Growth during the season: young players who play, faster under good teachers (weeks 6, 12 and 18)
G.midGrow = () => { for (const p of G.all()) { const T = S.T[p.t]; if (!T || p.ps) continue; const a = G.age(p); if (a > 26 || p.pot - p.ovr < 2 || !p.st || (p.st.gs || 0) < S.week * .4) continue; const me = p.t === G.ut(), hc = me ? S.U.at : S.C[T.hc], cd = S.C[OFFP.includes(p.pos) ? T.oc : T.dc], t = (hc ? hc.dev : 60) * .6 + (cd ? cd.dev : 60) * .4; if (G.r() < .2 + (t - 65) * .008 + (me ? (S.U.devAll || 0) * .02 : 0)) { const o = p.ovr, k = G.bump(p, 1); if (k && me) S.grw = [{ i: p.i, o, n: p.ovr, y: S.year, w: S.week }, ...(S.grw || [])].slice(0, 40); } } };

// ---------- draft ----------
const DPOS = { QB: 14, RB: 22, WR: 38, TE: 17, OT: 26, OG: 19, C: 10, EDGE: 33, DT: 26, LB: 27, CB: 34, S: 22, K: 3, P: 3 };
const DVAL = { QB: 7, EDGE: 3, OT: 3, WR: 2.5, CB: 2, DT: 1, S: -1, LB: -1.5, TE: -1, OG: -1, C: -2, RB: -2, K: -16, P: -17 };
G.makeClass = () => {
  const out = [], real = S.year === START + 1 && DATA.cls ? DATA.cls : null, cnt = {}; if (real) for (const q of real) { const N = real.length, x = (q.rk - .5) / N, talent = 91 - 21 * Math.pow(x, .55) - (['K', 'P'].includes(q.pos) ? 6 : 0) + G.nrm(0, 1.2), pot = clamp(Math.round(talent + G.nrm(0, 5.2)), 60, 99), age = clamp(q.age || 22, 20, 25), ovr = clamp(Math.round(Math.min(pot - 2, talent - clamp(G.nrm(12, 2.5) - (age - 22) * 1.6, 5, 18) + 1)), 50, 84), p = G.mkPlayer(q.pos, ovr, pot, age, { t: 'DR', dy: S.year, n: q.n, col: q.col, ht: q.ht || BODY[q.pos][0], wt: q.wt || Math.round(BODY[q.pos][1]) }); p.gr = 88 - x * 24 + G.nrm(0, .3); p.err = [G.nrm(0, 3.4), G.nrm(0, 5)]; p.sc = 0; p.cmb = G.combine(p); cnt[q.pos] = (cnt[q.pos] || 0) + 1; out.push(p.i); }
  for (const pos in DPOS) { const n = DPOS[pos]; const str = G.nrm(0, 2.2); for (let k = cnt[pos] || 0; k < n; k++) { const top = pos === 'K' || pos === 'P' ? 78 : 90; const talent = top + str - (n > 5 ? 26 : 12) * Math.pow((k + G.r() * .8) / n, .62) + G.nrm(0, 1.5); const pot = clamp(Math.round(talent + G.nrm(0, 6.3)), 58, 99), age = G.wpick([21, 22, 23, 24], a => [3, 5, 3, .7][a - 21]), gap = clamp(G.nrm(12.5, 3) - (age - 22) * 1.8, 4, 20); const ovr = clamp(Math.round(Math.min(pot - 2, talent - gap - .5)), 48, 84); const p = G.mkPlayer(pos, ovr, pot, age, { t: 'DR', dy: S.year }); p.gr = talent + DVAL[pos] + G.nrm(0, 1.6); p.err = [G.nrm(0, 3.4), G.nrm(0, 5)]; p.sc = 0; p.cmb = G.combine(p); out.push(p.i); } }
  out.sort((a, b) => S.P[b].gr - S.P[a].gr); out.forEach((i, k) => { S.P[i].rk = k + 1; }); S.dc = out; G.needsBoard = null;
};
G.combine = p => { const w = p.wt, sp = p.sk[PHYS[p.pos][0]] || 65, base = { QB: 4.78, RB: 4.52, WR: 4.48, TE: 4.68, OT: 5.18, OG: 5.22, C: 5.2, EDGE: 4.7, DT: 5.05, LB: 4.64, CB: 4.46, S: 4.52, K: 4.9, P: 4.9 }[p.pos]; return { f: (base - (sp - 66) * .0105 + G.nrm(0, .03)).toFixed(2), v: Math.round((34 + (sp - 66) * .22 + G.nrm(0, 2)) * 2) / 2, b: Math.max(6, Math.round(({ OT: 24, OG: 26, C: 26, DT: 26, EDGE: 22, LB: 20, TE: 19, RB: 18 }[p.pos] || 13) + G.nrm(0, 4))) }; };
G.view = p => {                                                  // what your scouts think: [now lo, hi], [ceiling lo, hi]
  const ev = S.U.at.eval + (S.U.m.scout || 0) * .4, w = Math.max(1, (7.5 - (ev - 50) * .06) * [1, .62, .34, .12][p.sc || 0]), e = [1, .6, .3, .08][p.sc || 0] * (1 - (ev - 50) * .006), a = p.ovr + p.err[0] * e, b = p.pot + p.err[1] * e; const nl = Math.round(a - w * .6), nh = Math.round(a + w * .6), ch = Math.max(nh + Math.max(2, Math.round(w * .6)), Math.min(99, Math.round(b + w))), cl = Math.max(Math.round(a), Math.min(Math.round(b - w), ch - Math.round(w * 1.2)));
  return [[nl, nh], [Math.min(cl, 98), Math.min(99, ch)]];        // a low read on his ceiling still tops out above what he might already be, and stays as unsure as the rest
};
G.gradeV = p => { const v = G.view(p); return avg(v[1]) * .72 + avg(v[0]) * .28; };
G.setOrder = () => {                                             // pick numbers: worst first, playoff teams by exit
  const y = S.year, ord = S.order; const l = []; for (let r = 1; r <= 7; r++) { for (const o of ord) { const k = S.picks.find(p => p.y === y && p.r === r && p.o === o && !p.c); if (k) l.push(k); } for (const k of S.picks.filter(p => p.y === y && p.r === r && p.c).sort((a, b) => (b.v || 0) - (a.v || 0))) l.push(k); } l.forEach((k, i) => { k.n = i + 1; }); S.dq = l.map(k => k.id); S.di = 0;
};
G.aiDraftPick = t => {
  const nd = G.need(t); let b = null, bs = -1e9; for (const i of S.dc.slice(0, 46)) { const p = S.P[i]; const nq = G.ros(t).filter(q => q.pos === p.pos), yq = p.pos === 'QB' && nq.some(q => q.ovr >= 80 && G.age(q) < 33 || q.dy >= S.year - 1 && q.dr === 1 || q.dy === S.year && q.dr <= 5), same = nq.filter(q => q.dy === S.year && q.dr).length; const s = p.gr + ((p.i * 7919 + t.charCodeAt(0) * 131 + t.charCodeAt(1) * 17) % 100) / 100 * 4 + Math.min(nd[p.pos], 14) * .28 - (yq ? 25 : 0) - same * 3.5 - Math.max(0, nq.length - IDEAL[p.pos]) * 1.2 - (p.rk > S.di * 1.6 + 26 ? 4 : 0); if (s > bs) { bs = s; b = p; } } return b;
};
G.rookieCon = (p, n) => { const c = G.cap(S.year), tot = Math.max(G.minSal(0) * 4.25, c * (.158 * Math.exp(-.042 * (n - 1)) + .028 * Math.exp(-.006 * (n - 1)))), bon = n > 224 ? 100 : Math.max(120, (tot - G.minSal(0) * 4.2) * .92), y = [], pr = Math.round(bon / 4); const rem = tot - bon; for (let i = 0; i < 4; i++) { const b = Math.max(G.minSal(i, S.year + i), Math.round(rem * [.17, .23, .28, .32][i])); y.push([S.year + i, b, pr, 0, n <= 32 ? b : n <= 64 && i < 3 ? Math.round(b * .7) : i === 0 && n <= 100 ? b : 0, 0]); } return { s: S.year, end: S.year + 3, apy: Math.round(tot / 4), tp: 'rookie', opt: n <= 32 ? 1 : 0, y }; };
G.draftTake = (p, k) => { const nd0 = G.need(k.t), had = G.ros(k.t).filter(q => q.pos === p.pos && q.dy === S.year && q.dr).length, nk = nd0[p.pos] < 2 || had && p.pos === 'QB' ? 9 : 3 * had + Object.keys(nd0).filter(x => x !== 'K' && x !== 'P' && nd0[x] > nd0[p.pos]).length; S.dc = S.dc.filter(i => i !== p.i); p.dr = k.r; p.dp = k.n; p.dt = k.t; p.t = 'FA'; G.place(p, k.t); p.con = G.rookieCon(p, k.n); k.used = p.i; S.dlog.push([k.n, k.t, p.i, p.n, p.pos, p.rk, nk, k.r]); if (k.n === 1) G.news(`${G.full(k.t)} take ${p.pos} ${p.n} first overall.`, 'Draft', 1); if (k.t === G.ut()) G.log('draft', p, k.t, { n: k.n, rk: p.rk }); S.di++; };
// Draft-night grades. Like the analysts, they only know the consensus board and the roster, never how good a player really is.
// Value: where he was ranked against where he went. Need: how high his position sat on the team's list when the pick was made.
const LET = [[97, 'A+'], [93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [65, 'D+'], [60, 'D'], [-99, 'F']];
G.letter = x => LET.find(l => x >= l[0])[1];
G.pickGrade = d => {
  const [n, , , , pos, rk, nk] = d, v = Math.log((n + 14) / (rk + 14)), gap = n - rk, big = Math.max(3, n * .08); let x = 78 + (v > 0 ? 58 * Math.min(v, .4) : 46 * Math.max(v, -.9)); const w = [];
  if (gap >= big) w.push(`${gap} spots after his ranking`); else if (gap <= -big) w.push(`${-gap} spots before his ranking`); else w.push('About where he was ranked');
  if (nk != null) { x += nk < 3 ? 4 : nk < 6 ? 1.5 : nk >= 9 ? -3 : 0; if (nk < 3) w.push('fills a top need'); else if (nk >= 9) w.push('not a position of need'); }
  if ((pos === 'K' || pos === 'P') && n < 130) { x -= 8; w.push(`early for a ${pos === 'K' ? 'kicker' : 'punter'}`); }
  x = clamp(x, 45, 100); return { x, g: G.letter(x), w: w.join(', ') };
};
G.draftGrades = () => { const o = {}; for (const d of S.dlog || []) { const z = o[d[1]] = o[d[1]] || { t: d[1], l: [], s: 0, w: 0 }, g = G.pickGrade(d), w = Math.sqrt(G.chart(d[0])); z.l.push({ d, ...g }); z.s += g.x * w; z.w += w; } const l = Object.values(o).map(z => ({ t: z.t, l: z.l, x: z.s / z.w })), m = avg(l, z => z.x), sd = Math.max(2, Math.sqrt(avg(l, z => (z.x - m) ** 2))); for (const z of l) { z.x = clamp(84 + (z.x - m) / sd * 6.5, 50, 99);        // graded on a curve against the other teams
    z.g = G.letter(z.x); } return l.sort((a, b) => b.x - a.x); };
// Draft-day pick trades, shaped like the real ones (2018 to 2026): how often each round sees one, and what changes hands.
// form = [picks the team moving up gives, picks it gets, share]. In about one in four the team moving up also wants a second pick back.
const DTR = { rate: [.16, .22, .18, .14, .13, .05, .012], calls: [2.6, 2.6, 2.2, 2, 1.8, .9, .35], early: [[2, 1, 47], [3, 1, 19], [2, 2, 18], [3, 2, 14]], late: [[2, 1, 70], [2, 2, 20], [3, 2, 6], [1, 2, 4]] };
G.pv1 = k => k.y === S.year && k.n ? G.chart(k.n) : G.pickV(k);
G.upOffer = (k, b) => {                                          // team b.t, holding pick b, tries to get pick k. Returns { gives, wants } or null
  const V = G.pv1, late = k.r > 3, [ng, nw] = G.wpick(late ? DTR.late : DTR.early, f => f[2]), t = (late ? 1.02 : .98) + G.r() * (late ? .22 : .14), later = x => x.y > S.year || x.n > k.n;
  const add = G.picksOf(b.t).filter(x => x !== b && later(x) && V(x) < V(k) * 1.1 && !(x.r === 1 && x.y > S.year && k.r > 1)), ours = G.picksOf(k.t).filter(x => x !== k && later(x) && V(x) < V(k) * .75 && x.y === S.year), pairs = l => l.flatMap((x, i) => l.slice(i + 1).map(y => [x, y]));
  const G1 = ng === 1 ? add.filter(x => x.y > S.year).map(x => [x]) : ng === 2 ? add.map(x => [b, x]) : pairs(add).map(q => [b, ...q]), W1 = nw === 1 ? [[k]] : ours.map(x => [k, x]); let best = null, bs = 1e9;
  for (const g of G1) { const vg = sum(g, V); for (const w of W1) { const r = vg / sum(w, V), d = Math.abs(r - t) + G.r() * .02 + .12 * g.filter(x => x.y > S.year + 1).length; if (r > .95 && r < (late ? 1.45 : 1.25) && d < bs) { bs = d; best = { t: b.t, gives: g.map(x => x.id), wants: w.map(x => x.id), r }; } } }
  return best;
};
// who calls while you are on the clock. Decided once per pick, so asking again does not bring new teams.
G.calls = () => {
  if (S.ph && S.ph.k === S.dq[S.di] && S.ph.y === S.year) return S.ph.l; const k = G.asset(S.dq[S.di]), l = []; if (!k) return l;
  const cand = S.dq.slice(S.di + (k.r > 3 ? 4 : 2), S.di + (k.r > 3 ? 46 : 26)).map(G.asset).filter(x => x.t !== k.t), one = []; for (const x of cand) if (!one.some(q => q.t === x.t)) one.push(x); const p = DTR.calls[k.r - 1] / Math.max(6, one.length) * 1.25;
  for (const b of G.shuffle(one)) if (l.length < 4 && G.r() < p) { const o = G.upOffer(k, b); if (o) l.push(o); } S.ph = { y: S.year, k: k.id, l: l.sort((a, b) => b.r - a.r) }; return S.ph.l;
};
G.draftTradeUp = () => {                                        // AI teams moving up on each other
  const k = G.asset(S.dq[S.di]); if (!k || !G.ai(k.t) || G.r() > DTR.rate[k.r - 1]) return; const bs = G.shuffle(S.dq.slice(S.di + 2, S.di + (k.r > 3 ? 40 : 24)).map(G.asset).filter(x => x.t !== k.t && G.ai(x.t))); for (const b of bs.slice(0, 5)) { const o = G.upOffer(k, b); if (o) { G.trade(b.t, k.t, o.gives, o.wants, 1); S.dtu = (S.dtu || []).filter(x => x[0] === S.year).concat([[S.year, k.n]]); return; } }
};
G.undrafted = () => { for (const i of S.dc) { const p = S.P[i]; p.t = 'FA'; } for (const t in S.T) if (G.ai(t)) { const nd = G.need(t); const l = S.dc.map(i => S.P[i]).filter(p => p.t === 'FA').sort((a, b) => (b.gr + nd[b.pos] * .4) - (a.gr + nd[a.pos] * .4)).slice(0, 4); for (const p of l) { G.place(p, t); p.con = G.minCon(p, 3); } } S.dc = []; G.moreUDFA(); };

// ---------- free agency ----------
// Contract length. The NFL has no limit, so this follows what players really sign: about 4,800 veteran deals, 2018 to 2026.
// Money decides most of it (one year for a backup, three for a mid-level starter, four or five for a star), then age. Each player leans a little shorter or longer.
G.askYrs = (p, y = S.year) => {
  const a = G.age(p) + (y - S.year), v = G.mvPct(p.pos, p.ovr, G.age(p)), z = ((p.i * 7433 + y * 3571) % 997) / 997; if (p.pos === 'K' || p.pos === 'P') return p.ovr >= 82 ? 4 : p.ovr >= 76 ? 3 : z < .6 ? 1 : 2;
  let n = v < 1.2 ? (z > .87 ? 2 : 1) : v < 2.5 ? (z < .5 ? 1 : z < .85 ? 2 : 3) : v < 4.5 ? (z < .1 ? 1 : z < .38 ? 2 : z < .9 ? 3 : 4) : v < 7 ? (z < .06 ? 1 : z < .18 ? 2 : z < .65 ? 3 : 4) : v < 10 ? (z < .1 ? 2 : z < .4 ? 3 : z < .85 ? 4 : 5) : (z < .1 ? 3 : z < .6 ? 4 : 5);
  if (a >= 33 && p.pos !== 'QB' || a >= 37) n = Math.min(n, v >= 7 ? 2 : 1); else if (a >= 31) n = Math.min(n, p.pos === 'QB' && v >= 10 ? 4 : v >= 7 ? 3 : 2); else if (a >= 29) n = Math.min(n, 4); return n;
};
// The longest deal he would listen to. Six years has gone only to stars; ten has gone to one quarterback since 2004.
G.maxYrs = (p, y = S.year) => { const a = G.age(p) + (y - S.year), v = G.mvPct(p.pos, p.ovr, G.age(p)), n = G.askYrs(p, y); return Math.max(n, p.pos === 'QB' && v >= 15 ? (a <= 29 ? 10 : a <= 33 ? 6 : 4) : a >= 34 ? 2 : v >= 10 ? (a <= 30 ? 6 : 5) : v >= 2.5 ? (a <= 30 ? 5 : 3) : a <= 28 ? 4 : a <= 31 ? 3 : 2); };
// what each year past the length he wants adds to his price, because he gives up his next contract while salaries keep rising
const LONG = [0, .02, .05, .09, .14, .2, .27, .35, .44, .54];
G.ask = (p, t) => {                                              // what he wants per year, years, guarantee share
  const y = ['resign'].includes(S.phase) ? S.year + 1 : S.year, own = p.t === t || p.lt === t, me = t === G.ut(), a = G.age(p); let m = G.mv(p, y); if (G.yrsLeft(p) > 1) m *= .97; const up = a <= 25 ? 1 + Math.min(.12, (p.pot - p.ovr) * .012) : 1; let k = up * (p.tr.includes('Money first') ? 1.09 : 1) * (own && p.tr.includes('Loyal') ? .93 : 1); if (me) { k *= 1 - (S.U.at.neg - 60) * .0022; if (own) k *= 1 - (p.mor - 60) * .0028 - (p.tru - 55) * .002; k *= 1 - (S.U.m.rep - 50) * .0006; } const T = S.T[t]; if (T) { const r = (S.pw[t] || 16); k *= 1 - (17 - r) * (p.tr.includes('Ring chaser') ? .009 : .0025); } if (S.phase === 'fa') k *= [1.04, 1, .93, .84, .74, .66, .6][Math.min(S.faR || 0, 6)]; if (S.phase === 'week' && p.t === 'FA' || ['camp', 'pre', 'scout', 'draft'].includes(S.phase) && p.t === 'FA') k *= .62;
  const yrs = G.askYrs(p, y), g = clamp(.22 + (p.ovr - 70) * .017, .1, .64); return { apy: Math.max(G.minAvg(p, yrs, y), Math.round(m * k / 10) * 10), yrs, g };
};
// his terms at another length: the yearly price moves with the years, and past the length he wants the guaranteed share shrinks, since the money guaranteed barely grows
G.yrCost = (a, yrs) => yrs < a.yrs ? (a.yrs - yrs) * .03 : LONG[Math.min(9, yrs - a.yrs)];
G.gAt = (a, yrs) => yrs <= a.yrs ? a.g : a.g * (a.yrs + (yrs - a.yrs) * .3) / yrs;
G.apyAt = (p, a, yrs, o) => Math.round(a.apy * (1 + (G.yrCost(a, yrs) - (o ? G.clScore(p, o) : 0)) / (p.tr.includes('Money first') ? 1.25 : 1)) / 50) * 50;
G.offerScore = (p, t, o, a0 = G.ask(p, t)) => { const a = { ...a0, g: G.gAt(a0, o.yrs) }; let s = (o.apy / a.apy - 1) * (p.tr.includes('Money first') ? 1.25 : 1) + (o.gtd - a.g) * (o.gtd < a.g ? .35 + Math.max(0, p.ovr - 74) * .035 : .35) - (o.shape === 'back' ? .035 : 0) - (o.voids || 0) * .008 - (p.ovr >= 78 && o.gtd < a.g * .4 ? .3 : 0) - G.yrCost(a, o.yrs) + G.clScore(p, o); const lo = G.minAvg(p, o.yrs, o.y0 || S.year); if (o.apy <= lo * 1.05 && a.apy <= lo * 1.1) s += .05; return s; };
// Agents. Each has a style: o = where he opens against the real market, f = the lowest he would go, s = how fast he comes down,
// n = how many offers he hears before a final number, a = chance he takes a fair offer below his ask. The style is never shown, only heard in what he says.
const AGENT = { firm: { o: 1, f: 1, s: 0, n: 3, a: 0 }, deal: { o: 1.06, f: .945, s: .3, n: 5, a: .2 }, easy: { o: 1.04, f: .9, s: .38, n: 6, a: .35 } };
G.agent = (p, t) => { const own = p.t === t, x = ((p.i * 7919 + S.year * 104729) % 997) / 997 + (p.tr.includes('Money first') ? .2 : 0) - (own && p.tr.includes('Loyal') ? .2 : 0) + (p.ovr >= 86 ? .12 : 0) - (G.age(p) >= 31 ? .12 : 0) + (own && p.mor < 45 ? .12 : 0); return x > .72 ? 'firm' : x < .3 ? 'easy' : 'deal'; };
// where talks stand. They start fresh in each window, and an agent who walked away in season calls back after three weeks.
G.talks = p => { const k = S.year + (S.phase === 'resign' ? 'r' : S.phase === 'fa' ? 'f' : ['scout', 'draft', 'camp', 'pre'].includes(S.phase) ? 'o' : 'w'), g = p.ng; return g && g.k === k && !(g.x && S.phase === 'week' && S.week - g.w >= 3) ? g : { k, c: 0, n: 0, w: S.week, v: null }; };
G.want = (p, t, c) => { const a = G.ask(p, t); if (t !== G.ut() || S.phase === 'fa' && p.t === 'FA' || a.apy <= G.minAvg(p, a.yrs) * 1.1) return a; const s = AGENT[G.agent(p, t)], q = c == null ? G.talks(p).c : c; return { ...a, apy: Math.max(G.minAvg(p, a.yrs), Math.round(a.apy * (s.o - (s.o - s.f) * q) / 10) * 10) }; };
// a full set of terms he would sign right now, built around the years and structure you offered
G.counter = (p, t, o, more = 0) => { const w = G.want(p, t), yrs = clamp(o.yrs, Math.max(1, w.yrs - 1), G.maxYrs(p, S.phase === 'resign' ? S.year + 1 : S.year)), wg = G.gAt(w, yrs), gtd = clamp(Math.round(((o.gtd + wg) / 2 + more) * 20) / 20, Math.ceil(wg * 12) / 20, 1), q = { ...o, yrs, gtd, apy: w.apy }, k = p.tr.includes('Money first') ? 1.25 : 1; q.apy = Math.max(G.minAvg(p, yrs, o.y0 || S.year), Math.ceil(w.apy * (1 - G.offerScore(p, t, q, w) / k) / 50) * 50); return q; };
G.negotiate = (p, t, o) => {
  const A = G.agent(p, t), st = AGENT[A], g = { ...G.talks(p) }, last = p.n.split(' ').slice(1).join(' ') || p.n, shut = `${last}'s agent has ended talks. ${S.phase === 'resign' ? p.con && p.con.ntag ? 'He has a no-tag clause, so your next chance is free agency.' : 'You can still tag him if you have the tag, or try again if he reaches free agency.' : S.phase === 'week' ? 'Give it about three weeks.' : 'He may listen again later in the year.'}`;
  if (g.x) return { r: 'closed', m: shut };
  const yes = m => { delete p.ng; return { r: 'yes', m }; }, w = G.want(p, t), s = G.offerScore(p, t, o, w), at = x => G.money(G.apyAt(p, x, o.yrs, o)) + ' a year' + (o.yrs !== x.yrs ? ` over ${o.yrs}` : ''); if (s >= -.012) return yes();
  const v = G.offerScore(p, t, o), up = g.v == null || v > g.v + .008; g.w = S.week; p.ng = g;
  if (g.n >= st.n) { g.x = 1; return { r: 'closed', m: shut }; }
  if (s < -.25) { g.n += 2; g.v = Math.max(v, g.v == null ? -9 : g.v); p.mor = clamp(p.mor - 3, 0, 100); if (g.n > st.n) { g.x = 1; return { r: 'closed', m: `His agent laughed and hung up. ${shut}` }; } return { r: 'insult', left: st.n - g.n, m: `His agent laughed. ${last} heard about it, and the price is still ${at(w)}. Come back with something serious.` }; }
  if (g.n && up && st.a && G.offerScore(p, t, o, G.want(p, t, 1)) >= 0 && G.r() < st.a) return yes(`${last} wanted more, but he took your offer.`);
  g.n++; g.v = Math.max(v, g.v == null ? -9 : g.v); const c0 = g.c; g.c = Math.min(1, g.c + st.s * (up ? 1 : A === 'easy' ? .3 : 0) * (1 + (S.U.at.neg - 60) * .008) * (s > -.1 ? 1.2 : 1));
  const w2 = G.want(p, t); if (G.offerScore(p, t, o, w2) >= -.012) return yes(`His agent came down to ${G.money(G.apyAt(p, w2, o.yrs, o))} and you met there.`);
  const fin = g.n >= st.n, moved = w2.apy < w.apy, ct = G.counter(p, t, o), alt = A !== 'firm' && ct.gtd <= .85 ? G.counter(p, t, o, .15) : null, d = G.money(G.apyAt(p, w2, o.yrs, o));
  const m = fin ? `"This is our final number." It is ${d} a year. Turn it down and talks are over.` : A === 'firm' ? g.n === 1 ? `"The price is the price." His agent is not coming off ${d} a year.` : `Still ${d}. His agent says other teams would pay it today.` : !up ? moved ? `"That is the same offer." He came down a little anyway, to ${d} a year.` : `"You have not moved, so neither will we." He is still at ${d} a year.` : A === 'easy' ? s > -.1 ? `"We are close." ${last} wants to get this done, and his agent came down to ${d} a year.` : `His agent came down to ${d} a year and wants to keep talking.` : s > -.1 ? `"Meet us halfway." His agent came down from ${G.money(G.apyAt(p, w, o.yrs, o))} to ${d} a year.` : `"That is light." His agent gave a little, to ${d} a year, and wants to see you move too.`;
  return { r: s > -.1 ? 'near' : 'far', m, ct, alt: alt && alt.apy < ct.apy ? alt : null, left: st.n - g.n };
};
G.faStart = () => { S.faR = 0; S.faO = {}; for (const p of G.all()) if (p.t === 'FA') { p.neg = 0; p.newS = 0; p.intr = 0; } };
G.faRound = () => {
  const dec = [1, .97, .9, .8, .7, .62][Math.min(S.faR, 5)], pool = G.fap().filter(p => p.ovr >= (S.faR < 2 ? 70 : 62)).slice(0, 170), sp = {}, nd = {}, y = S.year; for (const t in S.T) if (G.ai(t)) { sp[t] = G.budget(t, y) - 9000; nd[t] = G.need(t); S.T[t].dir = G.direction(t); } const made = [];
  for (const p of pool) {
    const m = G.mv(p, y) * dec, of = []; for (const t in sp) { const l = G.ros(t).filter(q => q.pos === p.pos).sort((a, b) => b.ovr - a.ovr), s = l[STARTERS[p.pos] - 1], up = p.ovr - (s ? s.ovr : 58); let w = up > 0 ? .3 + up * .09 : l.length < IDEAL[p.pos] && S.faR >= 1 ? .16 : 0; if (p.pos === 'QB' && l[0] && l[0].ovr >= p.ovr - 2) w = l.length < 3 && p.ovr < 76 ? .2 : 0; if (S.T[t].dir === 'tank' && G.age(p) > 28) w *= .4; const role = (up > 0 ? 1 : .62) * (1 + clamp((sp[t] / G.cap(y) - .1) * 1.1, 0, .3)), apy = Math.max(G.minSal(p.ex), Math.round(m * role * (.93 + G.r() * .2) * (['contend'].includes(S.T[t].dir) ? 1.02 : 1) / 10) * 10); if (w > 0 && G.r() < w && sp[t] >= apy * .62) of.push({ t, apy, yrs: G.ask(p, t).yrs, gtd: G.ask(p, t).g }); }
    of.sort((a, b) => b.apy - a.apy); p.intr = of.length; const uo = S.faO[p.i]; const score = o => o.apy / m * (p.tr.includes('Money first') ? 1.35 : 1) + (o.gtd - .4) * .3 + (17 - (S.pw[o.t] || 16)) * (p.tr.includes('Ring chaser') ? .013 : .004) + (o.t === p.lt ? (p.tr.includes('Loyal') ? .12 : .03) : 0) + (o.me ? G.offerScore(p, G.ut(), o) * .5 - (o.apy / G.ask(p, G.ut()).apy - 1) * .5 + (S.U.m.rep - 50) * .0012 + (S.U.at.neg - 60) * .0012 : 0) + G.r() * .05; const all = of.slice(0, 5); if (uo) all.push({ ...uo, t: G.ut(), me: 1 }); if (!all.length) continue; all.forEach(o => { o.z = score(o); }); all.sort((a, b) => b.z - a.z); const top = all[0]; if (top.me && top.apy < m * .86 && S.faR < 4) { made.push({ p, r: 'wait' }); continue; } if (!top.me && S.faR === 0 && of.length < 2 && p.ovr < 80 && G.r() < .5) { if (uo) made.push({ p, r: 'wait' }); continue; }
    if (top.me) { const c = G.makeCon(p, uo.yrs, uo.apy, uo); if (G.space(G.ut()) < c.y[0][1] + c.y[0][2]) { made.push({ p, r: 'cap' }); continue; } G.sign(p, G.ut(), c); p.newS = 1; made.push({ p, r: 'yes', o: uo }); G.log('sign', p, G.ut(), { apy: uo.apy, yrs: uo.yrs, mv: G.mv(p) }); G.news(`${G.full(G.ut())} sign ${p.pos} ${p.n}: ${uo.yrs} years, ${G.money(uo.apy * uo.yrs)}.`, 'Signing', p.ovr >= 82 ? 1 : 0); }
    else { const c = G.makeCon(p, top.yrs, top.apy, { gtd: top.gtd, shape: 'back', ...G.clWant(p) }); sp[top.t] -= c.y[0][1] + c.y[0][2]; G.sign(p, top.t, c); p.newS = 1; const k = nd[top.t]; k[p.pos] = Math.max(0, k[p.pos] - 6); if (uo) made.push({ p, r: 'lost', o: top }); if (p.ovr >= 80) G.news(`${G.full(top.t)} sign ${p.pos} ${p.n}: ${top.yrs} year${top.yrs > 1 ? 's' : ''}, ${G.money(top.apy * top.yrs)}.`, 'Signing', p.ovr >= 87 ? 1 : 0); }
    delete S.faO[p.i];
  } S.faR++; G.powerUpdate(); return made;
};
G.aiResign = t => {                                             // before free agency
  const l = G.ros(t).filter(p => p.con && p.con.end === S.year).sort((a, b) => b.ovr - a.ovr); let sp = Math.min(G.space(t, S.year + 1), G.space(t, S.year + 2) - 12000); let tag = 0; const dir = S.T[t].dir;
  for (const p of l) { const m = G.ask(p, t), a = G.age(p); let w = p.ovr >= 86 ? .8 : p.ovr >= 80 ? .56 : p.ovr >= 74 ? .42 : p.ovr >= 68 ? .34 : .16; if (a >= PEAK[p.pos] + 2) w *= .55; if (dir === 'tank' && a > 28) w *= .4; if (p.pos === 'QB' && p.ovr >= 82) w = .97; const young = a <= 27 && p.ovr >= 82; if (sp > G.cap(S.year) * .25) w = Math.min(.95, w * 1.25); const vd = sum(p.con.y.filter(r => r[0] > S.year), r => r[2]); if (vd > 4000 && p.ovr >= 68) w = Math.max(w, clamp(.6 + vd / 40000, 0, .96));       // letting him go would drop all his void-year money on the cap at once, so teams extend instead
     if (G.r() < w && sp + vd > m.apy * .75) { const c = G.makeCon(p, m.yrs, m.apy, { gtd: m.g, y0: S.year + 1, shape: 'back', ...G.clWant(p) }); G.extend(p, c); sp -= c.y[0][1] + c.y[0][2]; if (p.ovr >= 84) G.news(`${S.T[t].nick} re-sign ${p.pos} ${p.n}: ${m.yrs} years, ${G.money(m.apy * m.yrs)}.`, 'Signing'); } else if (!tag && !p.con.ntag && (young || p.ovr >= 87) && sp > G.tagCost(p) && G.tagCost(p) < G.mv(p, S.year + 1) * 1.3 && G.r() < .6) { sp -= G.tagCost(p); G.tag(p); tag = 1; } }
  // extend young stars a year early
  for (const p of G.ros(t).filter(p => p.con && p.con.end === S.year + 1 && p.ex >= 2 && p.ovr >= 82 && G.age(p) <= 28)) if (G.r() < .5 && sp > 4000) { const m = G.ask(p, t); const c = G.makeCon(p, m.yrs, m.apy, { gtd: m.g, y0: S.year + 2, shape: 'back', ...G.clWant(p) }); const b = c.y.map(r => r[2]); G.extend(p, c); sp -= b[0]; }
};
G.tag = p => { const c = G.tagCost(p), y = S.year + 1; p.tgn = p.con.tp === 'tag' ? (p.tgn || 1) + 1 : 1; p.con.y = p.con.y.filter(r => r[0] <= S.year || r[5]); const v = p.con.y.find(r => r[0] === y); if (v) { v[1] = c; v[4] = c; v[5] = 0; } else p.con.y.push([y, c, 0, 0, c, 0]); p.con.end = y; p.con.apy = c; p.con.tp = 'tag'; p.mor = clamp(p.mor - 10, 0, 100); G.news(`${S.T[p.t].nick} place the franchise tag on ${p.pos} ${p.n} (${G.money(c)}).`, 'Tag', 1); };
G.optCost = p => Math.round(G.tagBase(p.pos) * (p.ovr >= 86 ? .82 : .62) / 10) * 10;
G.option = (p, yes) => { p.con.opt = 0; if (!yes) return; const y = p.con.end + 1, c = G.optCost(p); p.con.y.push([y, c, 0, 0, c, 0]); p.con.end = y; };
G.rollYear = () => {                                             // new league year: contracts expire, cap rolls over
  const y = S.year; const lost = {}; for (const t in S.T) { const T = S.T[t], left = G.cap(y) + (T.roll[y] || 0) - sum(G.ros(t), p => G.hit(p, y)) - (T.dead[y] || 0); T.roll[y + 1] = Math.round(clamp(left, -30000, 60000)); }
  S.year++; for (const p of G.all()) { if (p.t === 'RET' || p.t === 'FA') continue; if (!p.con || p.con.end < S.year) { const t = p.t; if (!S.T[t]) continue; if (p.con && !p.ps) { if (G.acc(p) + 1 >= 4) p.ufa = [S.year, t]; const v = sum(p.con.y.filter(r => r[0] >= S.year), r => r[2]); G.addDead(t, S.year, v); if (p.ovr >= 74) (lost[t] = lost[t] || []).push(p.i); if (p.pay && t === G.ut()) { p.pay = 0; G.meter('culture', -3); G.meter('rep', -1.5); G.news(`${p.n} was promised a new deal, never got one, and left.`, 'Your team', 1); } } p.lt = t; G.unplace(p); p.t = 'FA'; p.ps = 0; p.con = null; p.req = 0; p.hold = 0; } else p.con.y = p.con.y.filter(r => r[0] >= S.year); } S.lost = lost;
  for (const p of G.all()) p.ex = (p.ex || 0) + (p.t === 'DR' ? 0 : 1); for (let r = 1; r <= 7; r++) for (const t in S.T) S.picks.push({ id: 'k' + (++S.nid), y: S.year + 3, r, o: t, t }); S.picks = S.picks.filter(k => k.y >= S.year);
};
// ---------- compensatory picks: Appendix V of the 2020 labor deal ----------
// Who counts: a player with four or more seasons whose deal ran out and who signed with a new team before the draft ended. Cut players and minimum deals never count.
// Points: his place among all rostered players in yearly pay (lowest is 1), plus a point per 1% of snaps from 25% up, plus 20 for All-Pro. The top 5% are worth a 3rd, then 10% a 4th, 15% a 5th, 25% a 6th and 35% a 7th.
// Each one a team signs cancels one it lost: the best in the same round, else the best in a later round, else the closest in an earlier one. Four a team at most, and 32 for the league.
G.cfaList = () => G.all().filter(p => p.ufa && p.ufa[0] === S.year && S.T[p.t] && p.t !== p.ufa[1] && !p.ps && p.con && p.con.s === S.year && p.con.apy > G.minSal(p.ex, S.year) * 1.1).map(p => ({ i: p.i, f: p.ufa[1], t: p.t, a: p.con.apy, x: G.acc(p) }));
G.cfaFix = () => {                                               // freezes the list when the draft ends; a save from before this rule gets its list rebuilt from the signings on file
  if (!['camp', 'pre', 'week', 'playoffs'].includes(S.phase) || S.cfa && S.cfa.y === S.year) return;
  if (!G.all().some(p => p.ufa && p.ufa[0] === S.year)) for (const t in S.lost || {}) for (const i of S.lost[t]) { const p = S.P[i]; if (p && p.newS && G.acc(p) >= 4) p.ufa = [S.year, t]; }
  S.cfa = { y: S.year, l: G.cfaList() }; S.picks = S.picks.filter(k => !(k.c && k.y === S.year + 1 && k.v == null && k.t === k.o));
};
// a point for each 1% of his team's snaps, from 25% up. Before the season it goes by where he sits on the depth chart.
G.snapPts = p => { G.snFix(); const s = p.st || {}, w = S.phase === 'week' ? S.week - 1 + (S.sched.some(x => x.w === S.week && x.done) ? 1 : 0) : ['pre', 'camp', 'fa', 'scout', 'draft'].includes(S.phase) ? 0 : 18, n = Math.max(1, Math.min(17, w)); if (p.pos === 'K') return ((s.fga || 0) * 2 + (s.fgm || 0)) * 17 / n || (w ? 0 : 85); if (p.pos === 'P') return ((s.pn || 0) + (s.p20 || 0)) * 17 / n || (w ? 0 : 90);
  const k = w ? G.snapPct(p) : G.snapExp(p, p.t) * 95; return k >= 25 ? Math.min(100, k) : 0; };
G.compCalc = () => {
  const L = (S.cfa && S.cfa.y === S.year ? S.cfa.l : G.cfaList()).filter(c => S.P[c.i] && S.T[S.P[c.i].t]), ros = G.all().filter(p => S.T[p.t] && p.con && !p.ps).sort((a, b) => a.con.apy - b.con.apy), hon = p => p.hon.some(h => h[0] === S.year && h[1] === 'All-Pro') ? 20 : 0;
  const at = {}; ros.forEach((p, i) => { at[p.i] = i + 1 + G.snapPts(p) + hon(p); }); const all = Object.values(at).sort((a, b) => b - a), N = all.length, by = {}; for (const t in S.T) by[t] = { lost: [], got: [], won: [] };
  for (const c of L) { const p = S.P[c.i], v = at[c.i] || 0; let lo = 0, hi = N; while (lo < hi) { const m = lo + hi >> 1; if (all[m] > v) lo = m + 1; else hi = m; } const q = (lo + 1) / N; let r = q <= .05 ? 3 : q <= .1 ? 4 : q <= .15 ? 5 : q <= .25 ? 6 : q <= .35 ? 7 : 0; if (r && r < 5 && c.x >= 10 && p.pos !== 'QB') r = 5; by[c.f].lost.push({ ...c, v, r }); by[c.t].got.push({ ...c, v, r }); }
  const aw = []; for (const t in by) {
    const b = by[t]; for (const k of ['lost', 'got']) b[k].sort((x, y) => (x.r || 9) - (y.r || 9) || y.v - x.v); const l = b.lost.filter(c => c.r), g = b.got.filter(c => c.r); b.nl = l.length; b.ng = g.length;
    for (const c of g) { const f = l.filter(x => !x.x9), z = f.find(x => x.r === c.r) || f.find(x => x.r > c.r) || f.filter(x => x.r < c.r).pop(); if (z) { z.x9 = c.i; c.x9 = z.i; } }
    const w = l.filter(x => !x.x9).slice(0, 4).map(c => ({ t, r: c.r, v: c.v, i: c.i })); if (l.length && l.length === g.length && sum(l, x => x.v) - sum(g, x => x.v) > 300) w.push({ t, r: 7, v: -1, i: l[0].i, eq: 1 }); aw.push(...w); }
  aw.sort((a, b) => a.r - b.r || b.v - a.v); aw.splice(32); for (const a of aw) by[a.t].won.push(a); return { aw, by };
};
G.compPicks = () => {                                            // handed out when the season ends, for the next draft
  G.cfaFix(); const { aw } = G.compCalc(), y = S.year + 1, u = G.ut(); for (let i = 0; aw.length < 32 && i < 32; i++) aw.push({ t: S.order[i], r: 7, v: -10 - i }); if (S.picks.some(k => k.c && k.y === y && k.v != null)) return;
  for (const a of aw) S.picks.push({ id: 'k' + (++S.nid), y, r: a.r, o: a.t, t: a.t, c: 1, v: Math.round(a.v), ...(a.i ? { f: a.i } : {}) });
  const m = aw.filter(a => a.t === u && a.i); if (m.length) G.news(`${S.T[u].nick} are awarded ${m.length > 1 ? `${m.length} compensatory picks` : 'a compensatory pick'} in the ${y} draft: ${listAnd(m.map(a => `a ${a.r}${G.th(a.r)}${S.P[a.i] ? ` for losing ${S.P[a.i].n}` : ''}`))}.`, 'Your team', 1);
};

// ---------- coaches ----------
G.coachVal = c => c.role === 'hc' ? c.mot * .27 + c.mgmt * .2 + c.dev * .18 + Math.max(c.off, c.def) * .35 : c.role === 'oc' ? c.off * .7 + c.dev * .3 : c.def * .7 + c.dev * .3;
G.mkCoach = (role, o = {}) => { const i = ++S.nid, side = role === 'dc' ? 'def' : role === 'oc' ? 'off' : G.pick(['off', 'def']), q = G.nrm(63, 8), z = () => clamp(Math.round(G.nrm(q, 7)), 38, 94); const c = { i, n: G.nameGen(1), role, t: null, side, age: G.ri(36, 52), exp: 0, w: 0, l: 0, sb: 0, off: z(), def: z(), dev: z(), mot: z(), mgmt: z(), scheme: side === 'off' ? G.pick(['West Coast', 'Wide zone', 'Air raid', 'Power run', 'Spread option', 'Vertical', 'Erhardt-Perkins']) : G.pick(['4-3 over', '3-4 base', 'Cover 3', 'Quarters', 'Tampa 2', 'Blitz heavy', 'Multiple']), gen: 1, ...o }; if (side === 'off') c.def = Math.min(c.def, 62); else c.off = Math.min(c.off, 62); S.C[i] = c; return c; };
// ---------- where a coach works now, or worked last ----------
const JOBW = [[/pass game coordinator/, 'passing game coordinator'], [/\bHC\b/, 'head coach'], [/\bOC\b/, 'offensive coordinator'], [/\bDC\b/, 'defensive coordinator'], [/QB coach/, 'quarterbacks coach'], [/OLB coach/, 'outside linebackers coach'], [/OL coach/, 'offensive line coach'], [/DL coach/, 'defensive line coach'], [/TE coach/, 'tight ends coach']], RLN = { hc: 'head coach', oc: 'offensive coordinator', dc: 'defensive coordinator' };
G.jobTxt = c => {
  if (c.t) return ''; const was = c.lr && S.T[c.lt] ? `ormer ${S.T[c.lt].nick} ${RLN[c.lr]}` : ''; if (c.job) return c.job + (was ? `, f${was}` : ''); if (was) return `F${was}, out of work`;
  const f = c.from || (G._fr = G._fr || Object.fromEntries(DATA.league.coaches.filter(x => x.from).map(x => [x.n, x.from])))[c.n]; if (!f || c.gen) return '';
  const s = f.split(', ').map(x => { const ex = x.startsWith('ex-'); if (ex) x = x.slice(3); const k = x.split(' ')[0]; if (S.T[k]) x = S.T[k].nick + x.slice(k.length); for (const [a, b] of JOBW) x = x.replace(a, b); return (ex ? 'former ' : '') + x; }).join(', '); return s[0].toUpperCase() + s.slice(1);
};
// New names each year, in about the mix that got real coordinator jobs lately: passing and run game coordinators first, then position coaches, then college staffs.
const COLG = ['Alabama', 'Georgia', 'Ohio State', 'Michigan', 'Texas', 'Oregon', 'LSU', 'Penn State', 'Notre Dame', 'Clemson', 'Tennessee', 'USC', 'Oklahoma', 'Miami', 'Washington', 'Wisconsin', 'Iowa', 'Florida State', 'Boise State', 'Kansas State'];
G.coachJob = role => { const o = role === 'oc', r = G.r(), nk = () => S.T[G.pick(Object.keys(S.T).filter(t => t !== S.U.team))].nick; return r < .5 ? [`${nk()} ${G.r() < .75 ? 'passing' : 'run'} game coordinator`, 0] : r < .78 ? [`${nk()} ${G.pick(o ? ['quarterbacks', 'wide receivers', 'tight ends', 'offensive line', 'running backs'] : ['linebackers', 'secondary', 'defensive line', 'outside linebackers', 'cornerbacks'])} coach`, 1] : r < .94 ? [`${G.pick(COLG)} ${o ? 'offensive' : 'defensive'} coordinator`, 2] : [`${G.pick(COLG)} head coach`, 3]; };
G.coachIn = () => {
  if (S.cy === S.year) return; S.cy = S.year;
  for (const c of Object.values(S.C)) { if (c.t || c.ret || !c.i) continue; const out = S.year - (c.ly || c.iny || START - 1); if (c.age > 67 && G.r() < .4 || c.role !== 'hc' && out >= 3 && G.r() < .55 || out >= 6) { c.ret = 1; if (c.gen) delete S.C[c.i]; continue; } if (c.lr && !c.job && out >= 1 && G.r() < .5) c.job = G.coachJob(c.role === 'hc' ? c.side === 'def' ? 'dc' : 'oc' : c.role)[0]; }
  for (const role of ['oc', 'dc']) for (let k = 0, n = G.ri(6, 8); k < n; k++) {
    const [job, ty] = G.coachJob(role), m = (role === 'oc' ? 67 : 70) + [1, -2, 0, 5][ty], v = clamp(Math.round(G.nrm(m, 6)), 50, 90), x = { job, iny: S.year, age: ty === 3 ? G.ri(42, 56) : ty === 0 ? G.ri(33, 48) : G.ri(31, 50), dev: clamp(Math.round(G.nrm([73, 77, 74, 77][ty], 6)), 52, 94), mot: clamp(Math.round(G.nrm(70, 7)), 45, 92), mgmt: clamp(Math.round(G.nrm(65, 7)), 42, 88) };
    x[role === 'oc' ? 'off' : 'def'] = v; G.mkCoach(role, x);
  }
};
// Ratings move every year. A coordinator rises when his unit finishes above its talent and falls when it does not, and his development number follows how his young players did. Young coaches climb a little, coaches past 60 slip, and there is luck in it.
G.coachYear = () => {
  if (S.cyr === S.year) return; S.cyr = S.year; const T = Object.keys(S.T), rk = f => { const l = T.slice().sort((a, b) => f(b) - f(a)); return Object.fromEntries(l.map((t, i) => [t, i + 1])); }, st = Object.fromEntries(T.map(t => [t, G.str(t)])), tr = { off: rk(t => st[t].o), def: rk(t => st[t].d) };
  const gr = {}; for (const k of ['off', 'def']) { const v = Object.fromEntries(T.map(t => [t, avg(G.ros(t).filter(p => p.y0 && G.age(p) <= 26 && (k === 'off' ? OFFP : DEFP).includes(p.pos)), p => p.ovr - p.y0) || 0])), m = avg(T, t => v[t]); gr[k] = Object.fromEntries(T.map(t => [t, v[t] - m])); }
  for (const c of Object.values(S.C)) {
    if (c.ret || !c.i) continue; const ag = c.age <= 38 ? .6 : c.age <= 50 ? .2 : c.age <= 60 ? 0 : -.6, k = c.role === 'oc' ? 'off' : c.role === 'dc' ? 'def' : c.side === 'def' ? 'def' : 'off', o = { y: S.year }, set = (q, d) => { const a = Math.round(c[q]), b = clamp(Math.round(a + clamp(d, -5, 5)), 40, 97); if (b !== a) o[q] = b - a; c[q] = b; };
    if (c.t && S.T[c.t]) { const t = c.t, r = k === 'off' ? S.T[t].offRk : S.T[t].defRk, w = c.role === 'hc' ? .6 : 1, up = clamp((tr[k][t] - r) * .17, -3, 3) * w, win = (G.pct(S.T[t]) - (S.T[t].exp ?? .5)) * 6; set(k, up + ag + G.nrm(0, 1.2) - (c[k] - 74) * .07); set('dev', clamp((c.role === 'hc' ? (gr.off[t] + gr.def[t]) / 2 : gr[k][t]) * 1.5, -2.5, 2.5) + ag + G.nrm(0, 1.1) - (c.dev - 75) * .06); set('mot', win * .6 + G.nrm(0, 1) - (c.mot - 73) * .05); set('mgmt', win * .4 + (c.age < 50 ? .4 : 0) + G.nrm(0, .9) - (c.mgmt - 70) * .04); o.r = r; o.tr = tr[k][t]; o.t = t; }
    else { set(k, ag + G.nrm(0, 1.3) - (c[k] - 71) * .05); set('dev', ag + G.nrm(0, 1.3) - (c.dev - 74) * .05); }
    c.chg = o;
  }
};
G.hire = (c, t, role) => { c.pv = G.jobTxt(c) || (c.t && S.T[c.t] && c.t !== t ? `${S.T[c.t].nick} ${RLN[c.role]}` : c.pv); c.job = null; c.hy = S.year; if (c.t && S.T[c.t]) for (const k of ['hc', 'oc', 'dc']) if (S.T[c.t][k] === c.i) S.T[c.t][k] = null; c.t = t; c.role = role; c.yr = 0; S.T[t][role] = c.i; };
G.fireC = (t, role) => { const c = S.C[S.T[t][role]]; if (c) { c.t = null; c.lt = t; c.lr = role; c.job = null; c.ly = S.year; S.T[t][role] = null; } };
G.pool = role => Object.values(S.C).filter(c => !c.t && c.i && !c.ret && (c.role === role || role === 'hc' && ['oc', 'dc'].includes(c.role) && G.coachVal(c) > 66 || role !== 'hc' && c.role === 'hc' && c.side === (role === 'oc' ? 'off' : 'def'))).sort((a, b) => G.coachVal(b) - G.coachVal(a));
G.carousel1 = () => {                                            // firings and retirements after the season
  G.coachYear(); S.vac = []; const fired = []; for (const t in S.T) { const T = S.T[t], me = t === G.ut(), c = S.C[T.hc]; T.lw = G.pct(T); if (c) { c.w += T.w; c.l += T.l; c.exp++; c.yr = (c.yr || 0) + 1; c.age++; const exp = T.exp ?? .5; let h = (exp - T.lw) * 2.1 + (.45 - T.lw) * 1.4 + ((T.prev ?? .5) < .4 && T.lw < .4 ? .35 : 0) + (5 - (T.owner?.patience ?? 5)) * .05 - (c.yr <= 1 ? .35 : c.yr === 2 ? .1 : 0) - c.sb * .16 - (T.po ? .4 : 0) + (c.int ? .7 : 0); if (c.age > 66 && G.r() < (c.age - 66) * .06) { c.ret = 1; G.fireC(t, 'hc'); G.news(`${c.n} retires as ${T.nick} head coach.`, 'Coaches', 1); S.vac.push(t); } else if (h + G.nrm(0, .16) > .47 && !(me && S.U.mode === 'coach' && S.U.role === 'hc')) { G.fireC(t, 'hc'); fired.push(c); G.news(`${T.nick} fire head coach ${c.n} after going ${T.w}-${T.l}${T.t2 ? '-' + T.t2 : ''}.`, 'Coaches', 1); S.vac.push(t); } }
    T.prev = T.lw; for (const r of ['oc', 'dc']) { const k = S.C[T[r]]; if (k) { k.age++; k.yr = (k.yr || 0) + 1; if (!(me && G.gm())) { const rk = r === 'oc' ? T.offRk : T.defRk; if (rk > 24 && G.r() < .42 || k.age > 68) { G.fireC(t, r); G.news(`${T.nick} move on from ${r === 'oc' ? 'offensive' : 'defensive'} coordinator ${k.n}.`, 'Coaches'); } } } } } return fired;
};
G.carousel2 = () => {                                            // fill jobs; may take your coordinators
  const u = G.ut(); for (const t of G.shuffle((S.vac || []).slice())) { const T = S.T[t]; if (T.hc !== null && T.hc !== undefined || (t === u && S.U.role === 'hc')) continue; const cand = Object.values(S.C).filter(c => !c.ret && c.i && c.t !== t && !(c.lt === t && S.year - c.ly < 5) && !(c.t === u && c.hy === S.year) && (c.role !== 'hc' && c.t || !c.t && (c.role === 'hc' || G.coachVal(c) > 66))).map(c => { const Z = c.t ? S.T[c.t] : null; const rk = Z ? (c.role === 'oc' ? Z.offRk : Z.defRk) : 16; return { c, v: G.coachVal(c) * .6 + (c.role === 'hc' ? (c.w / Math.max(1, c.w + c.l) - .45) * 40 : 0) + (16 - rk) * .75 + G.nrm(0, 6) + (c.age > 62 ? -6 : 0) }; }).sort((a, b) => b.v - a.v)[0]; const c = cand ? cand.c : G.mkCoach('hc'); if (c.t === u) { S.U.poached = (S.U.poached || []); S.U.poached.push([c.n, c.role, t]); S.U.tree = S.U.tree || []; S.U.tree.push([c.n, t, S.year + 1]); } G.hire(c, t, 'hc'); c.int = 0; G.news(`${T.nick} hire ${c.n} as head coach.`, 'Coaches', 1); for (const r of ['oc', 'dc']) if (S.T[t][r] && G.r() < .6 && !(t === u && S.U.role === r)) G.fireC(t, r); }
  for (const t in S.T) for (const r of ['oc', 'dc']) if (!S.T[t][r] && !(t === u && (G.gm() || S.U.role === 'hc' || S.U.role === r))) { const l = G.pool(r).slice(0, 12); const c = l.length > 3 ? G.wpick(l, x => Math.pow(Math.max(1, G.coachVal(x) - 50), 2)) : G.mkCoach(r); G.hire(c, t, r); } S.vac = [];
  for (const r of ['oc', 'dc']) while (G.pool(r).length < 14) G.mkCoach(r); for (const c of Object.values(S.C)) if (c && !c.t && (c.idle = (c.idle || 0) + 1) > 4 && c.gen) delete S.C[c.i]; else if (c && c.t) c.idle = 0; else if (c && c.age++ > 70) c.ret = 1;
};
G.fap = pos => G.all().filter(p => p.t === 'FA' && !p.wv && (!pos || p.pos === pos)).sort((a, b) => b.ovr - a.ovr);
