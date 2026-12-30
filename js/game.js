// Play-by-play game engine. game.next() returns one thing at a time so the drive tracker can show it.
const OPLAN = {
  balanced: { n: 'Balanced', d: 'No tendency to attack. Small steady edge.', pass: 0, deep: 0, short: 0, sack: 1, run: .1, int: 1 },
  ground: { n: 'Ground and clock', d: 'Lean on the run, shorten the game.', pass: -.13, deep: -.02, short: .04, sack: .95, run: .15, int: .92, slow: 1 },
  quick: { n: 'Quick game', d: 'Ball out fast. Beats pressure, limits big plays.', pass: .05, deep: -.08, short: .15, sack: .66, run: 0, int: .84, comp: .018 },
  vertical: { n: 'Take the top off', d: 'Deep shots. Needs time, an arm and speed.', pass: .06, deep: .13, short: -.16, sack: 1.25, run: 0, int: 1.2 },
  action: { n: 'Play action', d: 'Punishes a loaded box. Needs a run threat.', pass: -.02, deep: .05, short: -.06, sack: 1.06, run: .05, int: .97 },
  tempo: { n: 'Up-tempo', d: 'More plays, tired defenses, tired you.', pass: .05, deep: 0, short: .08, sack: .9, run: .05, int: 1, fast: 1, comp: .012 }
};
const DPLAN = {
  base: { n: 'Base looks', d: 'Sound and simple. Nothing given away.', sack: 1, comp: 0, deep: 0, run: -.05, int: 1 },
  blitz: { n: 'Bring pressure', d: 'Sacks and mistakes, with open grass behind.', sack: 1.4, comp: -.012, deep: .05, run: .05, int: 1.12, big: 1.14 },
  shell: { n: 'Two-high shell', d: 'Take away deep shots, give up the run.', sack: .96, comp: .004, deep: -.09, run: .22, int: 1.08, big: .8 },
  box: { n: 'Load the box', d: 'Stop the run, dare them to throw.', sack: .98, comp: .015, deep: .04, run: -.62, int: .95, big: 1.08 },
  contain: { n: 'Mush rush and spy', d: 'Cage a running quarterback.', sack: .93, comp: .004, deep: -.02, run: -.05, int: 1, spy: 1 },
  bracket: { n: 'Bracket their top target', d: 'Double the best receiver, others get single coverage.', sack: .98, comp: -.004, deep: -.03, run: .06, int: 1.04, br: 1 }
};
// how much an offensive plan gains (yards-ish edge) against a defensive one
const EDGE_M = { ground: { shell: .45, box: -.45, blitz: .1, bracket: .2 }, quick: { blitz: .5, shell: -.12, box: .15, bracket: -.1 }, vertical: { box: .5, blitz: -.05, shell: -.55, bracket: -.25 }, action: { box: .55, base: .12, blitz: -.3, shell: -.1 }, tempo: { blitz: .15, bracket: .1, contain: .1 }, balanced: { base: .05 } };

// How well a plan suits these two teams, in the same units as everything else (about 1.5 is a big edge).
// The scouting report on the plan page describes exactly these signals.
G.fit = {
  balanced: () => .25, ground: (u, v) => clamp(((u.rb + u.rush) / 2 - v.rs) * .2, -1.3, 1.6), quick: (u, v) => clamp((v.pr - u.pb) * .24, -1, 1.7), vertical: (u, v) => clamp(((u.deep + u.qd) / 2 - v.dd) * .13 + (u.pb - v.pr) * .09, -1.7, 1.8), action: (u, v) => clamp((u.rush - 78) * .1 + (u.rb - v.rs) * .07, -1.1, 1.3), tempo: (u, v) => clamp((u.q - 82) * .11, -1.2, 1.3),
  base: () => .25, blitz: (v, o) => clamp((77 - o.qi) * .13 + (v.cv - 79) * .1, -1.5, 1.7), shell: (v, o) => clamp(((o.deep + o.qd) / 2 - 79) * .15 - (o.rb + o.rush - 158) * .04, -1.4, 1.6), box: (v, o) => clamp((o.rb + o.rush - o.q - o.recv) * .13, -1.6, 1.7), contain: (v, o) => clamp((o.qm - 81) * .12, -1.4, 1.5), bracket: (v, o) => clamp((o.wrs[0].ovr - Math.max(o.wrs[1].ovr, o.tes[0].ovr) - 4) * .14, -1, 1.5)
};
G.filmAcc = () => clamp(.45 + (S.U.at.mgmt - 50) * .009, .4, .85);   // how often the tendency on film is what they run
G.aiPlan = (t, u, o) => {                                       // AI picks plans from its strengths and yours
  const off = G.wpick(Object.keys(OPLAN), k => ({ balanced: 2.2, ground: 1 + Math.max(0, (u.rb + u.rush) / 2 - (u.q + u.recv) / 2) * .5 + (o.rs < 75 ? .8 : 0), quick: 1 + Math.max(0, o.pr - u.pb) * .25, vertical: .5 + Math.max(0, u.deep - 77) * .16 + Math.max(0, u.qd - 78) * .1, action: 1 + Math.max(0, u.rush - 78) * .12, tempo: .5 })[k]);
  const def = G.wpick(Object.keys(DPLAN), k => ({ base: 2.2, blitz: 1 + Math.max(0, u.cv - 77) * .12 + (o.qi < 74 ? .9 : 0), shell: .8 + Math.max(0, o.deep - 77) * .16, box: .7 + Math.max(0, o.rush + o.rb - o.q - o.recv) * .1 + (o.q < 74 ? .9 : 0), contain: o.qm > 84 ? 1.4 : .1, bracket: o.wrs[0].ovr > 88 ? 1.3 : .3 })[k]);
  return { off, def };
};
const sa = (p, k, v = 1) => { if (!p || p.ghost) return; p.gs = p.gs || {}; p.gs[k] = (p.gs[k] || 0) + v; };

const dayUnits = (g, t) => { G._gd = g.gd[t]; try { return G.units(t); } finally { G._gd = null; } };
G.newGame = (away, home, o = {}) => {
  G.homes();
  const g = { away, home, wk: S.week, pl: !!o.playoff, q: 1, clk: 900, sc: { [away]: 0, [home]: 0 }, to: { [away]: 3, [home]: 3 }, qs: { [away]: [0, 0, 0, 0, 0], [home]: [0, 0, 0, 0, 0] }, dn: 0, dist: 10, yl: 30, pos: null, log: [], n: 0, over: false, usr: o.user || null, watch: !!o.watch, ts: {}, drives: [], mom: 0, hurt: [], dec: 0, neutral: !!o.neutral }; g.site = o.site || (g.pl || !S.sched ? null : G.site(S.sched.find(z => z.w === S.week && z.a === away && z.h === home))); if (g.site) g.neutral = true;
  const HU = S.U; g.S = {}; g.gd = { [away]: G.dayList(away), [home]: G.dayList(home) };
  for (const t of [away, home]) {
    const T = S.T[t], u = dayUnits(g, t), me = t === HU.team, st = S.C[T.hc], oc = S.C[T.oc], dc = S.C[T.dc]; const A = me ? HU.at : null, role = me ? HU.role : null;
    const hO = me && role === 'hc' ? A.off : st ? st.off : 65, hD = me && role === 'hc' ? A.def : st ? st.def : 65, ocv = me && role === 'oc' ? A.off : oc ? oc.off : 62, dcv = me && role === 'dc' ? A.def : dc ? dc.def : 62;
    let bo = (ocv - 65) * .075 + (hO - 68) * .055, bd = (dcv - 65) * .075 + (hD - 68) * .055;
    if (me) { const m = HU.m; bo += HU.prepO * .32; bd += HU.prepD * .32; const all = (m.morale - 55) * .034 + (m.culture - 55) * .028 - Math.max(0, m.fatigue - 40) * .035 + (A.mot - 65) * .03; bo += all; bd += all; const dd = -G.diff() * 1.9; bo += dd; bd += dd; if (HU.role !== 'hc') { bo += 0; } }
    else { const m = (T.mo || 55) - 55; bo += m * .02; bd += m * .02; }
    if (t === home && !g.neutral) { bo += 1.4; bd += 1.4; }
    g.S[t] = { t, u, bo, bd, me };
    g.ts[t] = { ply: 0, yds: 0, py: 0, ry: 0, ra: 0, pa: 0, pc: 0, fd: 0, td3: 0, at3: 0, to: 0, sk: 0, pen: 0, peny: 0, top: 0 };
    for (const p of G.ros(t)) p.gs = null; for (const p of G.pss(t)) p.gs = null;
  }
  const h = S.T[home], open = g.site ? g.site.open : h.roof === 'open'; g.cold = !g.neutral && h.roof === 'open' && (S.week >= 12 || g.pl) && G.r() < (h.cold || 0) * .27 ? (G.r() < .45 ? 'snow' : 'cold and windy') : ''; if (!g.cold && open && G.r() < .09) g.cold = 'rain'; g.in = !open;
  for (const t of [away, home]) { const op = t === away ? home : away; const us = t === HU.team, sp = S.seenPlan; const pl = op === HU.team && sp && sp.o === t && sp.w === S.week && sp.y === S.year && G.r() < G.filmAcc() ? sp : G.aiPlan(t, g.S[t].u, g.S[op].u); g.S[t].off = us && HU.role !== 'dc' && HU.plan ? HU.plan.off : pl.off; g.S[t].def = us && HU.role !== 'oc' && HU.plan ? HU.plan.def : pl.def; }
  for (const t of [away, home]) { const a = g.S[t], b = g.S[t === away ? home : away]; a.bo += 1.7 + G.fit[a.off](a.u, b.u); a.bd += G.fit[a.def](a.u, b.u); }
  g.rec = G.r() < .5 ? away : home; g.open = g.rec; g.pend = 'kick';
  g.next = () => step(g); g.decide = (k, a) => decide(g, k, a); g.fin = () => { let x = 0; while (!g.over && x++ < 600) { const e = step(g); if (e.type === 'decision') decide(g, e.def, 1); } return g; };
  return g;
};
// Snaps. Every play from scrimmage counts for both sides, and each lineup shares them by depth spot the way real teams do (2021 to 2025): linemen, corners and safeties hardly leave, backs and pass rushers rotate, and better players come off less.
const SHR = { QB: [1], RB: [.62, .3], WR: [.87, .76, .56, .24], TE: [.74, .4], OL: [.985, .985, .985, .985, .985], EDGE: [.67, .51, .36], DT: [.68, .53, .38], LB: [.95, .82, .5], CB: [.97, .89, .58], S: [.98, .9] };
G.shareOf = (pos, k, p, q) => { const b = (SHR[pos === 'OT' || pos === 'OG' || pos === 'C' ? 'OL' : pos] || [])[k] || 0; return !b || pos === 'QB' || b > .9 ? b : clamp(b + (pos === 'RB' ? k ? 0 : clamp((p.ovr - (q ? q.ovr : 70) - 6) * .006, -.1, .16) : clamp((p.ovr - 80) * .006, -.08, .12)), .05, .95); };
const snpAdd = (g, u, k) => { u[k] = (u[k] || 0) + 1; g.us = g.us || []; if (!g.us.includes(u)) g.us.push(u); };
G.shares = u => ({ o: [[u.qb, 'QB', 0], ...u.rbs.map((p, i) => [p, 'RB', i]), ...u.wrs.map((p, i) => [p, 'WR', i]), ...u.tes.map((p, i) => [p, 'TE', i]), ...u.ol.map(p => [p, 'OT', 0])], d: [...u.eds.map((p, i) => [p, 'EDGE', i]), ...u.dts.map((p, i) => [p, 'DT', i]), ...u.lbs.map((p, i) => [p, 'LB', i]), ...u.cbs.map((p, i) => [p, 'CB', i]), ...u.ss.map((p, i) => [p, 'S', i])] });
// a season already under way when counting began: earlier games are filled in from starts
G.snFix = () => { if (S.snf) return; S.snf = 1; for (const t in S.T) { const q = S.T[t].ss; if (q && q.g) q.so = q.sd = q.g * 62; } for (const p of G.all()) if (p.st && p.st.g && S.T[p.t] && SHR[p.pos === 'OT' || p.pos === 'OG' || p.pos === 'C' ? 'OL' : p.pos]) { const k = STARTERS[p.pos] - 1, a = avg([...Array(k + 1).keys()], i => G.shareOf(p.pos, i, p)); p.st.sn = Math.round(((p.st.gs || 0) * a + Math.max(0, p.st.g - (p.st.gs || 0)) * G.shareOf(p.pos, k + 1, p)) * 62); } };
G.snCount = g => { const got = new Map(), jit = {}; for (const u of g.us || []) { const l = G.shares(u); for (const [side, n] of [['o', u.no || 0], ['d', u.nd || 0]]) if (n) for (const [p, pos, k] of l[side]) { if (!p || p.ghost) continue; const j = jit[p.i] = jit[p.i] || 1 + (G.shareOf(pos, k, p) > .9 ? 0 : clamp(G.nrm(0, .09), -.25, .2)); got.set(p, (got.get(p) || 0) + n * Math.min(1, G.shareOf(pos, k, p, pos === 'RB' ? u.rbs[1] : null) * j)); } if (!g.pl) { const q = S.T[u.t].ss; q.so = (q.so || 0) + (u.no || 0); q.sd = (q.sd || 0) + (u.nd || 0); } } for (const [p, n] of got) { const z = g.pl ? (p.pst = p.pst || {}) : (p.st = p.st || {}); z.sn = (z.sn || 0) + Math.round(n); } };
G.snTeam = (t, pos) => { const q = S.T[t] && S.T[t].ss; return q ? (DEFP.includes(pos) ? q.sd : q.so) || 0 : 0; };
// share of his team's snaps this season, 0 to 100
G.snapPct = p => { const n = G.snTeam(p.t, p.pos); return n && p.st && p.st.sn ? Math.min(100, p.st.sn / n * 100) : 0; };
const opp = (g, t) => t === g.away ? g.home : g.away;
const mmss = s => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, Math.round(s)) % 60).padStart(2, '0');
const spot = (g, yl = g.yl, t = g.pos) => yl === 50 ? 'midfield' : yl > 50 ? `${opp(g, t)} ${100 - yl}` : `${t} ${yl}`;
const score = (g, t, n) => { g.sc[t] += n; g.qs[t][Math.min(g.q, 5) - 1] += n; g.mom = clamp(g.mom + (t === g.home ? 1 : -1) * n / 7, -2, 2); };
// every score in order: [quarter, clock, team, what, how, away score, home score]. The try after a touchdown sits on the same line.
G.scoring = g => {
  const out = []; let a = 0, h = 0; for (const e of g.log) { const na = e.sc[g.away], nh = e.sc[g.home], l = out[out.length - 1]; if (e.kind === 'pat' && l) { l[4] += ` (${e.sd})`; l[5] = na; l[6] = nh; } else if (na !== a || nh !== h) { const n = na - a + nh - h; out.push([e.q, e.clk, na > a ? g.away : g.home, n === 6 ? 'TD' : n === 3 ? 'FG' : 'Safety', e.sd || (n === 2 ? `${S.T[na > a ? g.away : g.home].nick} defense` : 'Touchdown'), na, nh]); } a = na; h = nh; } return out;
};
const say = (g, txt, x = {}) => { txt = txt.replace(/\bthe midfield/g, 'midfield'); const e = { type: 'play', q: g.q, clk: mmss(g.clk), t: g.pos, dn: g.dn, dist: g.dist, yl: g.yl, txt, sc: { ...g.sc }, ...x }; g.log.push(e); return e; };
const last = p => G.last(p.n);

function newDrive(g, t, yl, how) { if (g.dr) endDrive(g, g.dr.res || how || ''); g.pos = t; g.yl = clamp(Math.round(yl), 1, 99); g.dn = 1; g.dist = Math.min(10, 100 - g.yl); g.dr = { t, s: g.yl, e: g.yl, ply: 0, yds: 0, q: g.q, clk: g.clk, res: '' }; }
function endDrive(g, res) { if (!g.dr) return; g.dr.res = res; g.dr.e = g.yl; g.drives.push(g.dr); g.dr = null; }
// Onside kicks: always declared, legal at any time (2026 rule). Recovery is rare, so it is a last resort.
// a teammate who lands on a loose ball, usually a lineman
const saver = (u, not) => G.pick([...u.ol, u.rbs[0], u.tes[0]].filter(p => p && p !== not && !p.ghost).concat(u.ol[0]));
const onsideP = (g, from) => clamp(.07 + (g.S[from].u.kr - 76) * .0015, .045, .11);
// When coaches really try it, from NFL play-by-play 2021 to 2026: one score down, about the last 3 minutes with no timeouts and 90 seconds with three.
// Two scores down, from about 5 minutes. Three scores down, a bit over half the time from 7 minutes.
const onsideCall = (g, from) => { const d = -lead(g, from), T = clamp(g.to[from], 0, 3); if (g.q !== 4 || d <= 0) return false; return d <= 8 ? g.clk < [190, 138, 132, 92][T] + G.nrm(0, 14) : d <= 16 ? g.clk < [390, 380, 310, 295][T] + G.nrm(0, 45) : d <= 24 ? G.r() < (g.clk < 420 ? .58 : .3) : G.r() < .12; };
function kickNext(g) {
  const from = opp(g, g.rec), u = g.usr, d = lead(g, from);
  const call = onsideCall(g, from);
  if (u && g.watch && from === u && S.U.role === 'hc' && g.clk > 0 && g.q === 4 && d < 0 && (d >= -8 ? g.clk < 240 : d >= -16 ? g.clk < 480 : d >= -24)) {
    g.dec++; g.wait = { type: 'decision', kind: 'onside', title: 'Kick it deep or go onside?', text: `You trail by ${-d} with ${mmss(g.clk)} left and have ${g.to[u]} timeout${g.to[u] === 1 ? '' : 's'}.`, opts: [{ k: 'deep', l: 'Kick deep', h: 'Trust your defense to get it back' }, { k: 'on', l: 'Onside kick', h: `About ${Math.round(onsideP(g, from) * 100)}% to recover. Miss and they start near midfield` }], def: call ? 'on' : 'deep' }; return g.wait;
  }
  return call && !(u && g.watch && from === u) ? onside(g, from) : kickoff(g, from);
}
function onside(g, from) {
  const rt = opp(g, from), ok = G.r() < onsideP(g, from), at = G.ri(45, 49), k = g.S[from].u.k; g.pend = null; g.clk -= Math.min(g.clk, G.ri(1, 3));
  newDrive(g, ok ? from : rt, ok ? at : 100 - at); if (ok) g.mom = clamp(g.mom + (from === g.home ? 1 : -1) * .8, -2, 2);
  return say(g, ok ? `Onside kick. ${S.T[from].nick} recover it at the ${spot(g)}!` : `${last(k)} tries the onside kick. ${S.T[rt].nick} fall on it at the ${spot(g)}.`, { kind: 'kick', big: ok ? 'good' : 'miss' });
}
// Kick and punt returns, from NFL play-by-play 2025 and 2026. [share of returns, yard line a kick return reaches] and [share, punt return yards]; past the last share it goes the distance.
const KRET = [[0, 6], [.01, 13], [.05, 21], [.1, 23], [.25, 26], [.5, 29], [.75, 32], [.9, 38], [.95, 43], [.98, 52], [.99, 63], [.9967, 90]], PRET = [[0, 0], [.1, 0], [.25, 5], [.5, 10], [.75, 14], [.9, 20], [.95, 27], [.975, 42], [.9863, 58]];
const retYds = Q => { const x = G.r(); if (x >= Q[Q.length - 1][0]) return 100; const k = Q.findIndex(q => q[0] > x), [a, b] = Q[k - 1], [c, d] = Q[k]; return Math.round(b + (d - b) * (x - a) / (c - a)); };
// The longer the return, the more often a flag brings it back.
const kFlag = y => y < 25 ? .055 : y < 30 ? .08 : y < 35 ? .115 : y < 40 ? .155 : y < 50 ? .2 : .26, pFlag = y => y < 15 ? .095 : y < 30 ? .13 : .19;
// Who returns kicks and punts, by spot on the depth chart (share of real returns, 2023 to 2025): mostly the last receivers and backup running backs, now and then a corner, almost never a starter. The last number covers everyone deeper.
const RETW = { k: { WR: [.007, .04, .045, .055, .37], RB: [.03, .105, .28], CB: [.008, .005, .005, .046] }, p: { WR: [.036, .074, .077, .148, .54], RB: [.004, .004, .036], CB: [.005, .005, .007, .065] } };
// Among backups, years in the league matter a little: young backs get more kickoffs, and hardly anyone is still returning by year ten (2023 to 2025).
const retAge = (p, k) => p.ex >= 9 ? (k === 'k' ? .35 : .6) : k === 'k' && p.pos === 'RB' ? p.ex <= 3 ? 1.2 : .7 : 1;
const retPool = (t, k, off = []) => Object.entries(RETW[k]).flatMap(([pos, w]) => {
  const l = (S.T[t].dep[pos] || []).map(i => S.P[i]).filter(p => p && p.t === t && !p.ps && !p.ir && !p.inj && !p.hold && !off.includes(p.i)), top = Math.min(w.length - 1, l.length > STARTERS[pos] ? l.length - 1 : l.length), sp = p => Math.max(4, p.sk[pos === 'CB' ? 2 : 0] - 65) ** 2 * retAge(p, k), deep = l.slice(top), tot = sum(deep, sp), rest = sum(w.slice(top), x => x);
  return l.map((p, i) => [p, i < top ? w[i] : rest * sp(p) / tot]);          // the faster of the backups gets it, with a lean to younger ones
});
// a team keeps the same main returner through the season, with others mixed in, more so on kickoffs
const retMan = (g, t, k = 'k') => {
  const T = S.T[t], off = g.gd[t].off.concat(g.gd[t].rest || []), l = retPool(t, k, off), rt = T.rtn = T.rtn && T.rtn.y === S.year ? T.rtn : { y: S.year, ...(S.year === START ? (DATA.league.ret || {})[t] : {}) }; if (!l.length) return g.S[t].u.wrs[2] || g.S[t].u.wrs[0]; const pk = x => G.wpick(x, a => a[1])[0];
  if (!rt[k] || !S.P[rt[k]] || S.P[rt[k]].t !== t || S.P[rt[k]].ps) rt[k] = pk(l).i; const m = l.find(a => a[0].i === rt[k]); g.rm = g.rm || {}; const gk = t + k, a = l.find(x => x[0].i === g.rm[gk]) || (m && l.length > 1 ? [pk(l.filter(x => x !== m))] : [pk(l)]); g.rm[gk] = a[0].i;
  return m && G.r() < (k === 'k' ? .62 : .88) ? m[0] : a[0];
};
const retPen = (g, t, punt) => { const x = G.r(), n = x < (punt ? .6 : .8) ? 'Holding' : x < (punt ? .9 : .95) ? 'Illegal block above the waist' : 'Illegal blindside block', y = n.startsWith('Illegal blind') ? 15 : 10; return { n, y, on: at => { const v = Math.max(1, Math.min(y, Math.floor(at / 2))); g.ts[t].pen++; g.ts[t].peny += v; return at - v; } }; };
function kickoff(g, from) {
  const rt = opp(g, from), nick = S.T[rt].nick; g.pend = null; const x = G.r();
  if (x < .19) { newDrive(g, rt, 35); return say(g, `Kickoff into the end zone. Touchback, ${nick} start at the ${spot(g)}.`, { kind: 'kick' }); }
  if (x < .202) { newDrive(g, rt, 40); return say(g, `Kickoff out of bounds. ${nick} start at the ${spot(g)}.`, { kind: 'kick' }); }
  const w = retMan(g, rt), c = clamp(Math.round(G.nrm(4.2, 3.4)), 0, 18), end = Math.max(c, retYds(KRET)), y = end - c, td = end === 100, fl = G.r() < kFlag(y);
  if (fl) {
    const f = retPen(g, rt), foul = clamp(Math.round(c + G.nrm(22.5, 4)), 5, Math.min(end, 99)), at = f.on(foul); g.clk -= Math.min(g.clk, td ? 12 : 6); newDrive(g, rt, at);
    return say(g, td ? `${last(w)} takes the kickoff all the way back, but there is a flag! ${f.n} on the ${nick}. No touchdown, they start at the ${spot(g)}.` : `Kickoff. ${last(w)} returns it ${y} yards to the ${spot(g, end, rt)}, but a flag brings it back. ${f.n} on the ${nick}, who start at the ${spot(g)}.`, { kind: 'pen', big: td || y >= 40 ? 'flg' : '' });
  }
  if (td) { score(g, rt, 6); g.pos = rt; g.clk -= Math.min(g.clk, 12); sa(w, 'rtd'); g.pend = 'pat'; return say(g, `${last(w)} takes the kickoff all the way back for a touchdown!`, { big: 'td', t: rt, sd: `${w.n} ${100 - c}-yard kickoff return` }); }
  g.clk -= Math.min(g.clk, y >= 40 ? 8 : 5);
  if (G.r() < .008) { g.ts[rt].to++; sa(w, 'fl'); if (g.q >= 5) g.otp++; newDrive(g, from, 100 - end); return say(g, `Kickoff. ${last(w)} fumbles on the return, and ${S.T[from].nick} recover at the ${spot(g)}!`, { kind: 'kick', big: 'int' }); }
  newDrive(g, rt, end); return say(g, y >= 40 ? `Kickoff. ${last(w)} breaks loose for ${y} yards, out to the ${spot(g)}!` : `Kickoff. ${last(w)} returns it ${y} yards. ${nick} start at the ${spot(g)}.`, { kind: 'kick', big: y >= 40 ? 'big' : '' });
}
// Two-minute warning: second quarter, fourth quarter, and the overtime period that can end the game. Shown once per period by step().
const warnDue = g => g.w2 !== g.q && (g.q === 2 || g.q === 4 || g.q === 5 && !g.pl || g.q === 6);
const WARN_SOON = 136;                                           // from here down, the warning saves about as much as a timeout would
// live = seconds the play itself takes. The rest is the clock running between plays, which the warning cuts off at 2:00.
function runoff(g, sec, live = sec) { const T = g.ts[g.pos]; let s = Math.min(sec, g.clk); if (g.clk > 120 && g.clk - s < 120 && warnDue(g)) s = Math.max(g.clk - 120, Math.min(s, live)); g.clk -= s; T.top += s; }
const lead = (g, t) => g.sc[t] - g.sc[opp(g, t)];

function step(g) {
  if (g.over) return { type: 'end' };
  if (g.wait) return g.wait;
  if (g.hold) {                                                  // the last play ended in bounds and the clock is running: his chance to stop it
    if (g.clk <= 0 || !g.dr || g.pend) g.hold = 0; else { const u = g.usr, d = lead(g, u), mine = g.dn > 2 && (g.q === 2 || d === 0 && g.yl < 62), n = g.to[u];
      const how = d < 0 ? `you trail by ${-d}` : d ? `you lead by ${d}` : 'it is tied', then = !mine ? '' : g.dn === 3 ? ' One more stop and you should get the ball back.' : 117 - g.yl > 62 ? ' They will probably punt, so this is time for your offense.' : ' They will probably kick, so this is time for your offense to answer.';
      g.wait = { type: 'decision', kind: 'late', title: 'Stop the clock?', text: `The clock is running at ${mmss(g.clk)}${g.q === 2 ? ' before halftime' : ''} and ${how}${d >= 0 && g.yl >= 62 ? ', but they are in field goal range' : ''}. They face ${g.dn}${G.th(g.dn)} and ${g.yl + g.dist >= 100 ? 'goal' : g.dist} at ${g.yl === 50 ? '' : 'the '}${spot(g)}.${then} You have ${n} timeout${n > 1 ? 's' : ''}${g.q === 2 ? ', and any you do not use are gone at halftime' : ''}.`, opts: [{ k: 'to', l: 'Use a timeout', h: `Saves about ${Math.round(g.hold)} seconds` }, { k: 'no', l: 'Let it run', h: g.hold >= g.clk ? 'The clock runs out' : `Next snap around ${mmss(g.clk - g.hold)}` }], def: !mine || (g.q === 2 ? halfTO(g, g.dn - 1, g.yl, g.dist) : tiedTO(g, g.dn - 1, g.yl, g.dist)) >= .33 ? 'to' : 'no' }; return g.wait; }
  }
  if (g.clk > 0 && g.clk <= 120 && warnDue(g)) { g.w2 = g.q; return say(g, 'Two-minute warning.', { kind: 'q', big: 'note' }); }
  if (g.clk <= 0 && g.pend !== 'pat') { const e = quarter(g); if (e) return e; }
  if (g.pend === 'kick') return kickNext(g);
  if (g.pend === 'pat') return pat(g);
  if (g.pend && g.pend.fk) { const f = g.pend.fk; g.pend = null; newDrive(g, opp(g, f), 36); return say(g, `Free kick after the safety. ${S.T[g.pos].nick} ball.`, { kind: 'kick' }); }
  if (g.q >= 5 && !g.pl && g.clk <= 0) return finish(g);
  if (g.dn === 4) return fourth(g);
  const ke = g.pos ? kickEarly(g) : 0; if (ke) {
    if (isUser(g, 'o') && S.U.role === 'hc') { if (ke >= .5 && g.askk !== g.n) { g.askk = g.n; g.dec++; const f = 117 - g.yl, d = lead(g, g.pos); g.wait = { type: 'decision', kind: 'fourth', title: 'Send the kicker out now?', text: `${d === 0 ? 'Tied' : d > 0 ? `Up ${d}` : `Down ${-d}`}, ${mmss(g.clk)} left in the ${['', 'first', 'second', 'third', 'fourth', 'overtime'][Math.min(g.q, 5)]}. ${g.dn === 1 ? 'First' : g.dn === 2 ? 'Second' : 'Third'} down at the ${spot(g)}.`, opts: [{ k: 'fg', l: `Kick from ${f}`, h: `${last(g.S[g.pos].u.k)} is about ${Math.round(fgP(g.S[g.pos], f, g.cold) * 100)}%${d < -8 ? ', then you need the ball back' : ''}` }, { k: 'go', l: 'Run a play', h: g.clk <= 10 ? 'The clock may run out' : 'Take a shot at the end zone' }], def: 'fg', conv: 0 }; return g.wait; } }
    else if (G.r() < ke) return fourthDo(g, 'fg');
  }
  return play(g);
}
function quarter(g) {
  if (g.q === 2) { endDrive(g, 'Half'); g.q = 3; g.clk = 900; g.to[g.away] = g.to[g.home] = 3; g.rec = opp(g, g.open); g.pend = 'kick'; return half(g); }
  if (g.q === 4) {
    if (g.sc[g.away] !== g.sc[g.home]) return finish(g);
    endDrive(g, 'End of regulation'); g.q = 5; g.clk = g.pl ? 900 : 600; g.to[g.away] = g.to[g.home] = g.pl ? 3 : 2; g.rec = G.r() < .5 ? g.away : g.home; g.otf = g.rec; g.otp = 0; g.pend = 'kick'; return say(g, 'Tied after four quarters. Overtime.', { kind: 'q', big: 'note' });
  }
  if (g.q >= 5) { if (g.sc[g.away] !== g.sc[g.home] || !g.pl) return finish(g); g.q++; g.clk = 900; if (g.q % 2) g.to[g.away] = g.to[g.home] = 3; return null; }
  g.q++; g.clk = 900; return say(g, g.q === 2 ? 'End of the first quarter.' : 'End of the third quarter.', { kind: 'q' });
}
function half(g) {
  const u = g.usr; if (u && g.watch) {
    const T = g.ts[u], O = g.ts[opp(g, u)], d = lead(g, u), role = S.U.role, op = []; g.dec++;
    if (role !== 'dc') op.push({ k: 'o_run', l: 'Lean on the run', h: `${T.ra ? R1(T.ry / T.ra) : 0} yards a carry so far` }, { k: 'o_pass', l: 'Open it up', h: `${T.pa ? R1(T.py / T.pa) : 0} yards a throw so far` });
    if (role !== 'oc') op.push({ k: 'd_press', l: 'Send more pressure', h: `${T.sk} sack${T.sk === 1 ? '' : 's'} so far` }, { k: 'd_safe', l: 'Keep everything in front', h: `They have ${O.yds} yards` });
    op.push({ k: 'fire', l: d < 0 ? 'Challenge the room' : 'Demand sixty minutes', h: 'Motivation and trust decide how it lands' });
    g.wait = { type: 'decision', kind: 'half', title: 'Halftime adjustments', text: `${S.T[g.away].nick} ${g.sc[g.away]}, ${S.T[g.home].nick} ${g.sc[g.home]}. You have twelve minutes and one point you can really get across.`, opts: op, def: op[0].k }; return g.wait;
  }
  return say(g, 'Halftime.', { kind: 'q', big: 'note' });
}
function finish(g) { endDrive(g, 'End of game'); g.over = true; const a = g.sc[g.away], h = g.sc[g.home]; const e = say(g, a === h ? `Final. A ${a}-${h} tie.` : `Final. ${G.full(a > h ? g.away : g.home)} win ${Math.max(a, h)}-${Math.min(a, h)}.`, { kind: 'final', big: 'final' }); e.type = 'final'; return e; }
function otCheck(g) { // called after a possession ends in overtime
  if (g.q < 5) return false; g.otp++; if (g.otp >= 2 && g.sc[g.away] !== g.sc[g.home]) return true; return false;
}
const isUser = (g, side) => g.usr && g.watch && g.pos && (side === 'o' ? g.pos === g.usr : g.pos !== g.usr);

// How often real coaches go for two, by lead or deficit right after the touchdown (2021 to 2026, leaning on 2024 and later where coaches have changed, like down 8 early in the fourth). Anything not listed is a kick.
const TWO = { q2: { '-5': .11, '-2': .38, 1: .36, 5: .19 }, q3: { '-18': .78, '-12': .13, '-11': .12, '-10': .7, '-9': .22, '-8': .11, '-5': .6, '-2': .92, 1: .64, 4: .1, 5: .55, 12: .21, 19: .36 },
  q4: { '-19': .22, '-18': .9, '-16': .55, '-13': .88, '-12': .31, '-10': 1, '-9': .44, '-8': .4, '-5': 1, '-2': .95, 1: .94, 4: .36, 5: 1, 7: .13, 12: .86, 15: .29, 19: .29, 26: .17 },
  end: { '-25': .18, '-19': .5, '-18': .68, '-17': .64, '-16': .78, '-15': .14, '-13': .85, '-12': .7, '-11': .18, '-10': 1, '-9': .35, '-8': .56, '-5': 1, '-2': 1, '-1': .12, 1: 1, 4: .64, 5: 1, 7: .1, 12: .78, 15: .25, 19: .22 } };
// Down 1 after a late touchdown, tie it or go for the win: how often real coaches went for two by time left (149 tries, 2021 to 2026). Road teams gamble more. In overtime all five went.
const winTwo = g => g.q >= 5 ? .9 : g.q === 4 ? (g.clk <= 30 ? .36 : g.clk <= 60 ? .3 : g.clk <= 120 ? .15 : g.clk <= 300 ? .11 : g.clk <= 600 ? .02 : 0) * (g.neutral ? 1 : g.pos === g.home ? .65 : 1.35) : 0;
const twoOk = g => { const o = g.S[g.pos], d = g.S[opp(g, g.pos)]; return clamp(.475 + (G.off(o.u) + o.bo - G.def(d.u) - d.bd) * .012, .3, .65); };
const twoP = (g, d) => d === -1 && g.q >= 4 ? winTwo(g) : (g.q === 2 ? TWO.q2 : g.q === 3 ? TWO.q3 : g.q === 4 ? (g.clk > 420 ? TWO.q4 : TWO.end) : g.q >= 5 ? { '-2': 1, '-1': .19 } : {})[d] || 0;
function pat(g) {
  const t = g.pos, d = lead(g, t), p2 = twoP(g, d); if (g.q >= 5 && g.otp >= 1 && d > 0) { g.pend = null; return finish(g); }
  if (isUser(g, 'o') && S.U.role === 'hc' && (p2 >= (g.q === 2 ? .3 : .01) || g.q >= 3 && [-9, -8, -1, 4].includes(d)) && g.ask2 !== g.n) {   // anything a real coach ever does here is his call, never a silent roll
    const mg = v => v === 0 ? 'ties it' : v > 0 ? `puts you up ${v}` : `leaves you down ${-v}`;
    const win = d === -1 && (g.q >= 5 || g.q === 4 && g.clk <= 300); g.ask2 = g.n; g.dec++; g.wait = { type: 'decision', kind: 'two', title: win ? 'Tie it, or go for the win?' : 'Kick or go for two?', text: `Touchdown! You ${d === 0 ? 'are tied' : d > 0 ? `lead by ${d}` : `trail by ${-d}`} with ${mmss(g.clk)} left in ${g.q >= 5 ? 'overtime' : 'the ' + (g.q === 2 ? 'second' : g.q === 3 ? 'third' : 'fourth')}.${win ? g.q >= 5 ? ' Make it and the game is over.' : g.clk <= 5 ? ' One play decides it.' : ` Make it and you lead by 1. Miss it and you need ${g.clk <= 110 ? 'an onside kick' : 'a stop'}.` : ''}`, opts: [{ k: 'xp', l: win ? 'Kick to tie' : 'Kick it', h: `About 95% good, ${mg(d + 1)}` }, { k: 'two', l: win ? 'Go for two and the win' : 'Go for two', h: `Staff says ${Math.round(twoOk(g) * 100)}%, ${mg(d + 2)}` }], def: p2 >= .5 ? 'two' : 'xp' }; return g.wait;
  }
  return patDo(g, isUser(g, 'o') && S.U.role === 'hc' ? false : G.r() < p2);
}
function patDo(g, two) {
  const t = g.pos, o = g.S[t], d = g.S[opp(g, t)]; let e;
  if (two) { const ok = G.r() < twoOk(g); if (ok) score(g, t, 2); e = say(g, ok ? 'The two-point try is good.' : 'The two-point try fails.', { kind: 'pat', big: ok ? 'good' : '', sd: ok ? 'two-point try good' : 'two-point try failed' }); }
  else { const ok = G.r() < clamp(.945 + (o.u.kr - 76) * .003 - (g.cold ? .03 : 0), .85, .995); if (ok) score(g, t, 1); sa(o.u.k, 'xa'); if (ok) sa(o.u.k, 'xm'); e = say(g, ok ? 'Extra point is good.' : `${last(o.u.k)} misses the extra point.`, { kind: 'pat', sd: ok ? `${o.u.k.n} kick` : 'kick missed' }); }
  endDrive(g, 'Touchdown'); if (otCheck(g)) { g.pend = null; g.clk = 0; g.force = 1; if (g.sc[g.away] !== g.sc[g.home]) { const f = finish(g); f.txt = e.txt + ' ' + f.txt; return f; } }
  g.rec = opp(g, t); g.pend = 'kick'; return e;
}
const fgP = (o, dist, w) => clamp(1 / (1 + Math.exp(-(5.35 - .083 * dist + (o.u.kr - 76) * .055 - (w ? .5 : 0)))) + .015, .03, .995);
// Fourth-down calls by real NFL coaches, quarters 1 to 3, 2023 to 2026: [go %, field goal %], the rest punt. Rows are field position, columns yards to go (1, 2, 3-4, 5-7, 8+).
const CALL4 = [[35, [[22, 0], [4, 0], [1, 0], [1.5, 0], [1, 0]]], [45, [[63, 0], [14, 0], [7, 0], [2, 0], [1, 0]]], [55, [[89, 1], [52, 0], [24, 1], [10, 0], [3, 1]]], [63, [[96, 3], [80, 10], [65, 17], [27, 30], [4, 33]]], [80, [[82, 18], [46, 54], [28, 72], [7, 93], [2, 98]]], [95, [[87, 13], [45, 55], [16, 84], [3, 97], [1, 99]]], [100, [[94, 6], [68, 32], [29, 71], [10, 90], [4, 96]]]];
// Extra push to go for it when trailing in the fourth quarter outside field goal range, by time left: down 1-3, 4-8, 9-16, 17+
const PUSH4 = [[120, [6.2, 9, 9, 5.8]], [180, [4.2, 4.6, 9, 4.8]], [240, [3.4, 3, 7.4, 5.2]], [300, [.6, 2, 5.8, 4.2]], [420, [1.6, 2.4, 4.4, 4.2]], [600, [.9, .4, 2.6, 3.1]], [901, [.3, .9, 2.1, 3.3]]];
// And in the first three quarters, by the score: [margin up to, push outside field goal range, push inside it]. Real plays, 2022 to 2026.
const PUSH13 = { 1: [[-9, -.6, -.3], [-1, 0, -.25], [99, -.55, -.2]], 2: [[-21, 1.2, 2.4], [-17, 1.2, .5], [-14, .6, 1], [-9, .4, .2], [-1, .15, .1], [0, -.3, -.3], [8, -.5, .1], [16, -1, 0], [99, -1.5, -.25]], 3: [[-28, 2.6, 4.2], [-21, 2.1, 3.6], [-17, 1.5, 2.2], [-14, .8, 1.6], [-9, .8, .35], [-1, .2, .1], [0, -.6, -.75], [8, -.6, -.55], [16, -.7, -.5], [99, -1.5, -.3]] };
const lgt = p => Math.log(p / (1 - p)), unl = x => 1 / (1 + Math.exp(-x));
function coachCall(g, f, pg, ag) {
  const d = lead(g, g.pos), c = g.clk, n = g.dist, row = CALL4.find(x => g.yl <= x[0])[1][n <= 1 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4], can = f <= 62 && pg > .3; let go = row[0] / 100, fg = row[1] / 100;
  if (g.q <= 3 && !(g.q === 2 && c <= 60)) { const k = PUSH13[g.q].find(z => d <= z[0])[g.yl >= 63 ? 2 : 1], g0 = go; go = unl(lgt(clamp(go, .01, .985)) + k); fg = g0 < 1 ? fg / (1 - g0) * (1 - go) : 0; }
  if (g.q === 4 && d < 0) {
    if (f <= 57 && can) {                                       // in range: chasing a touchdown, or taking the points
      if (d >= -3) go = c < 120 ? (n <= 1 && c > 40 ? .3 : 0) : Math.min(go, n <= 1 ? .6 : .15);
      else if (d >= -8) go = c <= 120 ? 1 : c <= 300 ? .72 : c <= 420 ? .58 : c <= 600 ? .43 : .31;
      else if (d >= -11) go = n <= 2 ? (c <= 300 ? .52 : .8) : n <= 4 ? (c > 600 ? .55 : .18) : .1;
      else if (d >= -16) go = c < 480 ? 1 : .75; else go = c < 120 ? .94 : c < 480 ? .82 : .72;
      if (d < -3 && c > 420 || d < -11 && c > 480) go = clamp(go + (n <= 2 ? .25 : n > 7 ? -.2 : 0), 0, 1); fg = 1 - go;
    } else {
      if (d >= -3 && c < 130 && can) return 'fg'; if (d >= -16 && c < 75) return 'go'; const i = d >= -3 ? 0 : d >= -8 ? 1 : d >= -16 ? 2 : 3; go = unl(lgt(clamp(go, .012, .97)) + PUSH4.find(x => c <= x[0])[1][i]); fg = can && c > 120 ? Math.min(fg, 1 - go) : 0;
    }
  } else if (g.q === 4 && c < 420 && d <= 8) go *= g.yl <= 45 ? .55 : .7;       // protecting a lead or a tie late
  if (go > .02 && go < .98) go = clamp(go + ag, 0, 1); g.pgo = go; const x = G.r(); if (x < go) return 'go'; if (!can) return 'punt'; return x < go + fg || g.yl > 68 ? 'fg' : 'punt';
}
// First to third down with the clock dying: how often coaches send the kicker out now. Down 9 to 11 they need the points and an onside kick, so they do it earlier.
function kickEarly(g) {
  const t = g.pos, d = lead(g, t), f = 117 - g.yl, c = g.clk, T = g.to[t]; if (g.dn >= 4 || !g.dr || f > 62 || fgP(g.S[t], f, g.cold) < .3) return 0;
  if (g.q === 2 || g.q === 4 && d <= 0 && d >= -3 || g.q >= 5 && d <= 0 && d >= -3) return c <= (T > 0 ? 7 : 10) ? 1 : 0;
  if (g.q === 4 && d <= -9 && d >= -11) return c <= 20 ? 1 : g.yl >= 90 ? 0 : c <= 40 ? .5 : c <= 60 ? .2 : c <= 90 ? .06 : 0;
  return 0;
}
function fourth(g) {
  const t = g.pos, d = lead(g, t), o = g.S[t], f = 117 - g.yl, pg = fgP(o, f, g.cold), late = g.q === 4 && g.clk < 420; const conv = clamp(.66 - .052 * g.dist + (G.off(o.u) + o.bo - G.def(g.S[opp(g, t)].u) - g.S[opp(g, t)].bd) * .014, .08, .8);
  const st = S.C[S.T[t].hc], ag = t === S.U.team ? 0 : ((st ? st.mgmt : 60) - 65) * .003; g.pgo = 0; let call = coachCall(g, f, pg, ag); const hot = g.pgo >= .2 || call === 'go';
  if (g.q === 2 && g.clk < 12 && f <= 63) call = 'fg'; if (g.q === 4 && g.clk <= 150 && d <= 0 && d >= -2 && f <= 57) call = 'fg'; if (g.q >= 5 && d < 0) call = d >= -3 && f <= 56 ? 'fg' : 'go'; if (g.q >= 5 && d === 0) call = f <= 57 ? 'fg' : g.clk < 100 && g.yl > 35 ? 'go' : call === 'go' && g.yl < 50 ? 'punt' : call;
  const close = d <= 17, real = hot || (g.dist <= 6 && g.yl >= 35) || (late && d < 0) || (f <= 60 && f >= 48);
  if (isUser(g, 'o') && S.U.role === 'hc' && real && (close || hot) && (g.dec < 16 || late) && !(late && d < 0 && call === 'go' && g.clk < 60)) {
    g.dec++; const op = [{ k: 'go', l: 'Go for it', h: `Staff says ${Math.round(conv * 100)}% to convert` }]; if (f <= 65) op.push({ k: 'fg', l: `Kick from ${f}`, h: `${last(o.u.k)} is about ${Math.round(pg * 100)}%` }); if (g.yl < 68) op.push({ k: 'punt', l: 'Punt', h: 'Make them drive the field' });
    g.wait = { type: 'decision', kind: 'fourth', title: `Fourth and ${g.yl + g.dist >= 100 ? 'goal' : g.dist} at the ${spot(g)}`, text: `${d === 0 ? 'Tied' : d > 0 ? `Up ${d}` : `Down ${-d}`}, ${mmss(g.clk)} left in the ${['', 'first', 'second', 'third', 'fourth', 'overtime'][Math.min(g.q, 5)]}.`, opts: op, def: call, conv }; return g.wait;
  }
  return fourthDo(g, call);
}
function fourthDo(g, call) {
  const t = g.pos, o = g.S[t], op = opp(g, t); if (call === 'go') return play(g, true);
  if (call === 'fg') {
    const f = 117 - g.yl, ok = G.r() < fgP(o, f, g.cold); sa(o.u.k, 'fga'); runoff(g, 6); if (ok) { sa(o.u.k, 'fgm'); score(g, t, 3); if (f > (o.u.k.gs?.lg || 0)) sa(o.u.k, 'lg', f - (o.u.k.gs?.lg || 0)); }
    const e = say(g, ok ? `${last(o.u.k)} drills the ${f}-yard field goal.` : `${last(o.u.k)} misses from ${f}.`, { kind: 'fg', big: ok ? 'fg' : 'int', sd: ok ? `${o.u.k.n} ${f}-yard field goal` : '' });
    endDrive(g, ok ? 'Field goal' : 'Missed FG'); if (otCheck(g)) { const z = finish(g); z.txt = e.txt + ' ' + z.txt; return z; }
    if (ok) { g.rec = op; g.pend = 'kick'; } else newDrive(g, op, Math.max(20, 100 - g.yl + 7)); return e;
  }
  return punt(g);
}
// Punts by field position, from NFL play-by-play 2023 to 2026: [own yard line up to, gross when it stays in play, spread, touchback].
const PUNT = [[20, 50.4, 8, 0], [30, 50, 8, .02], [40, 48.4, 8, .07], [45, 44.1, 7, .14], [50, 41, 6.5, .16], [55, 36.8, 6, .16], [99, 32.7, 6, .21]];
// How a punt ends, by where it comes down (12,600 real punts, 2021 to 2026): [yard line up to, then returned, fair catch, downed for a punt from the kicking team's own 35 or worse, from the 36 to 45, and from the 46 on]. The rest go out of bounds.
// Nobody waves for a fair catch at the 1 or 2. Returners back away and hope it bounces into the end zone. They do it at the 3 about once in 1,200 fair catches.
const PEND = [[1, [.24, 0, .65], [.2, 0, .69], [.02, 0, .91]], [2, [.3, 0, .56], [.25, 0, .61], [.03, 0, .79]], [3, [.55, 0, .36], [.37, .01, .47], [.08, .025, .78]], [4, [.6, 0, .32], [.4, .035, .42], [.13, .07, .63]], [5, [.75, 0, .12], [.49, .055, .3], [.2, .15, .46]],
  [6, [.87, 0, .08], [.59, .12, .23], [.2, .3, .39]], [7, [.84, .01, .1], [.58, .17, .16], [.17, .46, .29]], [8, [.79, .04, .1], [.45, .32, .15], [.14, .59, .19]], [10, [.76, .08, .11], [.45, .37, .09], [.13, .64, .16]], [12, [.72, .14, .08], [.44, .43, .06], [.13, .69, .11]],
  [15, [.73, .18, .05], [.43, .44, .06], [.12, .67, .11]], [20, [.66, .23, .05], [.36, .45, .07], [.12, .51, .16]], [30, [.6, .25, .07], [.23, .32, .18], [.04, .14, .14]], [100, [.5, .24, .11], [.04, .02, .22], [0, 0, .25]]];
function punt(g) {
  const t = g.pos, o = g.S[t], op = opp(g, t), from = spot(g), D = 100 - g.yl, z = PUNT.find(x => g.yl <= x[0]), sk = o.u.pn - 76, pu = o.u.pu, rt = retMan(g, op, 'p'), nick = S.T[op].nick; sa(pu, 'pn');
  const end = (yl, team = op) => { newDrive(g, team, clamp(yl, 1, 99)); return spot(g); }, done = () => { endDrive(g, 'Punt'); return otCheck(g); };
  if (G.r() < .004) { runoff(g, 6); if (done()) return finish(g); const at = end(100 - g.yl + G.ri(5, 14)); return say(g, `Blocked! ${nick} get to ${last(pu)}'s punt and take over at the ${at}.`, { kind: 'punt', big: 'int', t: op }); }
  if (G.r() < clamp(z[3] * (1 - sk * .025), 0, .5)) { runoff(g, 7); sa(pu, 'pyd', D); if (done()) return finish(g); end(20); return say(g, `${last(pu)} punts from the ${from} into the end zone. Touchback.`, { kind: 'punt' }); }
  let L = Math.round(D - G.nrm(z[1] + sk * .16 - (g.cold ? 1.5 : 0), z[2])); if (L < 1) L = G.ri(1, 7); if (L <= 5 && G.r() < .33) L = G.ri(8, 11); L = Math.min(L, D - 15); const gross = D - L; sa(pu, 'pyd', gross);
  const pe = PEND.find(v => L <= v[0])[g.yl <= 35 ? 1 : g.yl <= 45 ? 2 : 3], pr = pe[0], pf = pe[1], x = G.r(), hd = `${last(pu)} punts ${gross} yards from the ${from}.`;
  if (x < pr) {
    const y = retYds(PRET), td = y === 100, to = td ? 100 : Math.min(97, L + y);
    if (G.r() < pFlag(y)) {
      const f = retPen(g, op, 1), foul = clamp(Math.round(L + Math.max(0, G.nrm(1, 7))), L, Math.min(to, 99)); runoff(g, td ? 13 : 12); if (done()) return finish(g); const back = f.on(foul); if (back < 20) sa(pu, 'p20'); const at = end(back);
      return say(g, td ? `${hd} ${last(rt)} takes it all the way, but there is a flag! ${f.n} on the ${nick}. No touchdown, they start at the ${at}.` : `${hd} ${y > 0 ? `${last(rt)} brings it back ${to - L}, but a flag wipes it out.` : 'There is a flag on the return.'} ${f.n} on the ${nick}, who start at the ${at}.`, { kind: 'pen', big: td || y >= 30 ? 'flg' : '' });
    }
    if (td) { runoff(g, 13); endDrive(g, 'Punt'); if (otCheck(g)) return finish(g); score(g, op, 6); g.pos = op; g.pend = 'pat'; sa(rt, 'rtd'); return say(g, `${hd} ${last(rt)} fields it, finds the edge and is gone. Touchdown!`, { big: 'td', t: op, sd: `${rt.n} ${100 - L}-yard punt return` }); }
    if (G.r() < .022) { g.ts[op].to++; sa(rt, 'fl'); runoff(g, 9); if (done()) return finish(g); const at = end(100 - L, t); return say(g, `${hd} ${last(rt)} drops it, and ${S.T[t].nick} recover at the ${at}!`, { kind: 'punt', big: 'int' }); }
    const ret = to - L; runoff(g, 12); if (L + ret < 20) sa(pu, 'p20'); if (done()) return finish(g); const at = end(L + ret); return say(g, `${hd} ${ret > 0 ? `${last(rt)} brings it back ${ret} to the ${at}.` : `${last(rt)} is dropped right there at the ${at}.`}`, { kind: 'punt', big: ret >= 30 ? 'big' : '' });
  }
  runoff(g, 8); if (L < 20) sa(pu, 'p20'); if (done()) return finish(g); const pf2 = G.r() < .034 ? retPen(g, op, 1) : 0, at = pf2 ? spot(g, L, op) : end(L), fly = pf2 ? end(pf2.on(L)) : ''; if (pf2) return say(g, `${hd} ${x < pr + pf ? 'Fair catch' : 'Downed'} at the ${at}, but ${pf2.n.toLowerCase()} on the ${nick} moves them back to the ${fly}.`, { kind: 'pen' }); return say(g, `${hd} ${x < pr + pf ? `Fair catch at the ${at}.` : x < pr + pf + pe[2] ? `Downed at the ${at}.` : `Out of bounds at the ${at}.`}`, { kind: 'punt', big: L <= 5 ? 'good' : '' });
}
function decide(g, k, auto) {
  const w = g.wait; if (!w) return null; g.wait = null; const u = g.usr, s = g.S[u];
  if (w.kind === 'two') return patDo(g, k === 'two');
  if (w.kind === 'fourth') { const go = k === 'go'; if (!auto) { S.U.gd.n++; if (k === w.def || (go && w.conv > .5)) S.U.gd.ok++; } return fourthDo(g, k); }
  if (w.kind === 'onside') return k === 'on' ? onside(g, u) : kickoff(g, u);
  if (w.kind === 'late') { const h = g.hold; g.hold = 0; if (k === 'to') { g.oto = ''; g.run = false; g.to[u]--; return say(g, `${S.T[u].nick} use a timeout.`, { kind: 'q' }); } runoff(g, h); if (g.oto && g.to[g.oto] > 0) { const z = g.oto; g.oto = ''; g.to[z]--; return say(g, `${S.T[z].nick} use a timeout.`, { kind: 'q' }); } return step(g); }
  const at = S.U.at; let txt = '';
  if (k === 'o_run') { const fit = s.u.rb + s.u.rush - g.S[opp(g, u)].u.rs * 2; s.bo += fit > 0 ? 1.1 : -.4; s.adjP = -.12; txt = fit > 0 ? 'The line takes over the plan. They look ready for it.' : 'The staff leans on the run. The front is still winning up there.'; }
  if (k === 'o_pass') { const fit = s.u.q + s.u.recv - g.S[opp(g, u)].u.cv * 2; s.bo += fit > 0 ? 1.1 : -.4; s.adjP = .1; txt = fit > 0 ? 'You hand your quarterback the keys for the second half.' : 'You open it up, and hope the coverage tires first.'; }
  if (k === 'd_press') { s.def = 'blitz'; s.bd += G.r() < .5 + (at.def - 65) * .01 ? 1.2 : -.5; txt = 'New pressure package going in.'; }
  if (k === 'd_safe') { s.def = 'shell'; s.bd += .7; txt = 'Two safeties deep. Tackle and make them earn it.'; }
  if (k === 'fire') { const ok = G.r() < .42 + (at.mot - 60) * .012 + (S.U.m.morale - 55) * .006; s.bo += ok ? 1.3 : -.6; s.bd += ok ? 1.3 : -.6; txt = ok ? 'The room gets loud on the way out. They heard you.' : 'You get nods. The tunnel is quiet.'; if (ok) S.U.xp.mot = (S.U.xp.mot || 0) + 1; }
  return say(g, 'Halftime. ' + txt, { kind: 'q', big: 'note' });
}

// The field shrinks near the goal line: less run room, tighter windows. By yards to go for the score, fitted to NFL play-by-play, 2023 to 2026.
const TIGHT = [[2, 1.5, 0.12], [5, 1.6, 0.165], [10, 1.05, 0.155], [15, 0.65, 0.06], [20, 0.4, 0.02]];      // [inside this, run yards lost, completion lost]
const tight = yl => TIGHT.find(z => 100 - yl <= z[0]) || [0, 0, 0];
// Outside the red zone, a good gain sometimes turns into a long touchdown
const gone = (g, y, pass) => { const left = 100 - g.yl; return y >= 12 && left > 20 && y < left && G.r() < (pass ? (left > 50 ? 0.02 : 0.038) : left > 50 ? 0.055 : 0.09) ? left : y; };
// Flags on plays from scrimmage, with NFL yardage and how often each is called (2024 to 2026): [name, share, yards, automatic first down, whistle before the snap, loss of down]
const FLAG = .0845, FLAG_O = [['False start', 37.5, 5, 0, 1], ['Holding', 28, 10], ['Delay of game', 10, 5, 0, 1], ['Offensive pass interference', 4, 10], ['Illegal formation', 3.7, 5], ['Illegal shift', 3.4, 5], ['Ineligible man downfield', 3, 5], ['Intentional grounding', 2.3, 10, 0, 0, 1], ['Unnecessary roughness', 1.7, 15], ['Illegal block', 1, 10], ['Illegal motion', .7, 5], ['Illegal use of hands', .7, 10], ['Too many men on the field', .5, 5], ['Chop block', .4, 15]],
  FLAG_D = [['Pass interference', 23.2, 0, 1], ['Defensive holding', 14.1, 5, 1], ['Offside', 12, 5], ['Unnecessary roughness', 9, 15, 1], ['Roughing the passer', 8, 15, 1], ['Neutral zone infraction', 7.3, 5, 0, 1], ['Illegal contact', 6.2, 5, 1], ['Face mask', 6.1, 15, 1], ['Illegal use of hands', 3.9, 5, 1], ['Encroachment', 2.7, 5, 0, 1], ['Too many men on the field', 2.7, 5], ['Horse collar tackle', .8, 15, 1]];
function flag(g, ran) {
  const t = g.pos, op = opp(g, t), off = G.r() < .594, pw = off ? t : op, [n, , yd, auto, dead, lod] = G.wpick(off ? FLAG_O : FLAG_D, x => x[1]), nick = S.T[pw].nick, left = 100 - g.yl, late = (g.q === 2 || g.q === 4) && g.clk <= 60; let y, tail = '';
  if (n === 'Pass interference') y = Math.min(left - 1, clamp(Math.round(G.nrm(15.5, 9.5)), 2, 50)); else y = Math.min(yd, Math.floor((off ? g.yl : left) / 2)); if (y < 1) return null;     // no more than half the distance to the goal, except interference, which goes to the spot
  const T = g.ts[pw]; T.pen++; T.peny += y; if (!dead) runoff(g, 6);
  if (off && (n === 'Holding' && g.yl <= 5 && G.r() < .2 || lod && g.yl <= 8 && G.r() < .3)) { T.peny -= y; score(g, op, 2); endDrive(g, 'Safety'); g.pend = { fk: t }; return say(g, `Flag. ${n} on ${nick} in the end zone. Safety!`, { kind: 'pen', big: 'int' }); }
  g.yl += off ? -y : y; if (off) g.dist += y; else if (auto || y >= g.dist) { g.dn = 1; g.dist = Math.min(10, 100 - g.yl); g.ts[t].fd++; tail = ' First down.'; } else g.dist -= y;
  if (off && ran && late && (dead || lod) && g.clk > 0 && !(g.q === 4 && lead(g, t) > 0)) { if (g.to[t] > 0) { g.to[t]--; tail += ' They use a timeout to avoid the 10-second runoff.'; } else { g.clk = Math.max(0, g.clk - 10); tail += ' Ten seconds come off the clock.'; } }
  const txt = `Flag. ${n} on ${nick}, ${y} yard${y > 1 ? 's' : ''}${yd && y < yd ? ', half the distance to the goal' : ''}${lod ? ', and loss of down' : ''}.${tail}`;
  if (lod && ++g.dn > 4) { const ev = say(g, txt + ' Turnover on downs.', { kind: 'pen', big: 'int' }); endDrive(g, 'Downs'); if (otCheck(g)) return finish(g); newDrive(g, op, 100 - g.yl); return ev; }
  return say(g, txt, { kind: 'pen' });
}
// Tied or down 1 or 2 in the last two minutes and already in field goal range: real offenses run it, let the clock go and kick with about 3 seconds left.
const sitFor = g => g.q === 4 && g.clk <= 120 && g.dr && lead(g, g.pos) <= 0 && lead(g, g.pos) >= -2 && g.yl >= 62;
const sitPass = g => g.yl >= 72 ? g.clk > 90 ? .27 : .05 : g.yl >= 67 ? .37 : .5;
// The defense answers with its timeouts to save time for one more drive. Share of chances taken, 2021 to 2026.
// Before halftime the defense stops the clock to get the ball back, or near its goal line to have time to answer a score. How often, from NFL play-by-play 2021 to 2026.
// It follows a play that went nowhere, not a first down: rows are where the ball is now (inside the 20, to the 40, to the other 38, to the 20, to the 10, to the 5, goal line), columns are yards still to go (3, 6, 8, 10, more).
const HALF_1 = [[.07, .33, .41, .6, .5], [.02, .02, .1, .12, .35], [0, 0, .03, .17, .17], [.07, .17, .17, .3, .3], [.18, .21, .45, .45, .5], [.6, .73, .75, .6, .6], [.6, .85, .85, .85, .85]],
  HALF_2 = [[.33, .67, .75, .83, .83], [.09, .16, .6, .58, .67], [.03, .1, .1, .37, .43], [.26, .36, .38, .5, .48], [.58, .58, .6, .8, .9], [.55, .4, .6, .6, .6], [.5, .4, .4, .4, .4]],
  HALF_3 = [[1, .64, .39, .14, .07, .07, .07], [.96, .87, .67, .55, .69, .69, .64], [.94, .78, .59, .58, .75, .82, .64]];
const halfTO = (g, dn, yl, left) => {
  if (g.q !== 2 || dn > 3 || g.clk > 240) return 0; const z = [20, 40, 62, 80, 90, 95, 100].findIndex(k => yl <= k), c = g.clk; if (c > 126) return dn > 1 ? .035 : 0;      // the two-minute warning is coming anyway
  if (!dn) return z < 4 || c <= 45 ? 0 : z === 4 ? .16 : z === 5 ? c > 70 ? .5 : .27 : .5;                                                                          // they just gave up a first down
  const more = g.dr && g.dr.dto; if (dn === 3) return clamp(HALF_3[c <= 25 ? 0 : c <= 70 ? 1 : 2][z] * (more ? 1.15 : 1), 0, 1);
  const k = left <= 3 ? 0 : left <= 6 ? 1 : left <= 8 ? 2 : left <= 10 ? 3 : 4, short = c > 45 ? 1 : c > 25 ? (dn === 1 ? [.7, .35, .4, 0, 0, .2, .2] : [1, .6, .5, .12, .2, .2, .2])[z] : z ? 0 : .35, p = (dn === 1 ? HALF_1 : HALF_2)[z][k] * short;
  return more && dn === 2 && c > 25 ? Math.max(p, .6) : p;                                                                                                          // once a coach starts, he keeps going until they move the chains
};
// Late in a tied game, before they are in field goal range. Only about 180 real chances to go on, so these are rounded.
const tiedTO = (g, dn, yl, left) => (g.q === 4 || g.q >= 5 && !g.pl) && g.clk <= 126 && yl < 62 ? [0, left >= 8 ? .2 : 0, .33, .75][dn] || 0 : 0;
const saveTO = (g, yl, diff, dn, left) => { if (g.q === 2) return halfTO(g, dn, yl, left); if (diff === 0 && yl < 62) return tiedTO(g, dn, yl, left); if (g.q !== 4 || diff > 0 || diff < -3 || g.clk > 180) return 0; const c = g.clk; if (diff === -3) return yl >= 67 && c <= 120 ? .25 : 0; return yl >= 62 ? c > 120 ? .3 : c > 25 ? .8 : .2 : yl >= 50 && c <= 120 ? .15 : 0; };
// receivers and tight ends run it now and then: about 1.5 receiver carries a game between the two teams (2023-25), fewer in short yardage or when killing the clock. A third of tight end carries are one-yard sneaks
const WRUN = (g, df) => { const w = (g.dist <= 3 ? .02 : g.dist <= 6 ? .031 : g.dist <= 10 ? .04 : .028) * (g.dn === 3 ? .6 : 1) * (g.q === 4 && df > 0 && g.clk < 300 ? .5 : 1), x = G.r(); return x < w ? 'WR' : x < w + (g.dist <= 1 ? .024 : .0025) ? 'TE' : ''; };
// Quarterback sneaks. With a yard to go the quarterback takes about 27% of the runs on third down and 38% on fourth (2021 to 2026), big runners and a few habitual sneakers far more than the rest.
// They get the yard about 80% of the time, 60% from the 1, against about 70% for a handoff.
const SNK = [.19, .1, .29, .4], snkQ = p => { const r = DATA.league.snk && DATA.league.snk[p.n]; if (r != null) return r; const h = ((p.i * 7919 + 13) % 997) / 997; return clamp(.5 + (qmob(p) - 55) * .024, .4, 2) * (.45 + h * 1.1); };
// How often a handoff that would have made it in short yardage gets stopped after all, by down and yards to go. Defenses load up for these.
const SHORT = [[.3, .3, .1], [.14, .14, .19], [.23, .23, .22], [.26, .16, .2]];
const qmob = p => p.sk[5] || 65;
function play(g, go4) {
  const t = g.pos, op = opp(g, t), o = g.S[t], d = g.S[op], O = OPLAN[o.off], D = DPLAN[d.def], u = o.u, v = d.u, T = g.ts[t], diff = lead(g, t), late = g.q === 4 || g.q >= 5; g.n++;
  const ex = ((EDGE_M[o.off] || {})[d.def] || 0), A = o.bo - d.bd + ex * 1.6 + (g.mom * (t === g.home ? 1 : -1)) * .25; const run0 = g.run; g.run = false; if (G.r() < FLAG) { const f = flag(g, run0); if (f) return f; } T.ply++; if (g.dr) g.dr.ply++; const sn0 = u, sn1 = v; snpAdd(g, sn0, 'no'); snpAdd(g, sn1, 'nd');
  if (g.dn === 3) T.at3++;
  const sit = sitFor(g), hurry = !sit && ((g.q >= 5 && !g.pl && (diff < 0 && g.clk < 180 || diff === 0 && g.clk < 120)) || (late && diff < 0 && g.clk < 240) || (g.q === 4 && diff === 0 && g.clk <= 100 && g.yl > 25) || (g.q === 2 && g.clk <= 120) || (late && diff <= -9 && g.clk < 480)), bleed = late && diff > 0 && g.clk < 300;
  if (bleed && g.clk <= (g.dn <= 1 ? 120 : g.dn === 2 ? 78 : 40) && g.dn < 4 && g.to[op] === 0) { g.clk = 0; T.ply--; u.no--; v.nd--; return say(g, `${S.T[t].nick} take a knee. That will do it.`, { kind: 'q' }); }
  let pp = g.dist <= 1 ? [.24, .22, .17, .16][g.dn - 1] : g.dn === 1 ? .5 : g.dn === 2 ? (g.dist >= 7 ? .63 : g.dist <= 3 ? .4 : .55) : g.dn === 3 ? (g.dist >= 5 ? .92 : g.dist >= 3 ? .8 : .6) : g.dist > 2 ? .92 : .81;
  pp += O.pass + (o.adjP || 0) + (u.q + u.recv - u.rb - u.rush) * .003 + (g.cold ? -.05 : 0); if (hurry && !(g.q >= 5 && diff === 0 && g.clk > 40)) pp = g.clk > 120 && diff >= -8 ? .8 : .9; if (sit) pp = sitPass(g); if (bleed) pp = Math.min(pp, g.dn === 3 && g.dist > 5 ? .55 : .2); else if (g.q === 4 && diff > 10) pp -= .2; if (g.yl > 96 && g.dist <= 2) pp -= .15;
  const soft = g.q === 4 && g.clk <= 300 && diff <= -4 && diff >= -8 ? .06 : 0;   // defenses protecting a one-score lead give up the short stuff
  let txt = '', y = 0, big = '', kind = 'run', stop = false, tov = false, scp = null, loose = 0;
  const tackler = () => G.wpick([...v.lbs, ...v.ss, ...v.dts.slice(0, 2), ...v.eds.slice(0, 2), ...v.cbs], p => ({ LB: 3.1, S: 2.3, CB: 1.3, DT: 1.1, EDGE: 1.2 })[p.pos] * (p.ovr / 75) || 1);
  if (G.r() < pp) {                                             // ---- pass
    kind = 'pass'; const prs = v.pr + d.bd - u.pb - o.bo * .5; const fast = u.qm > 82 ? .9 : 1;
    const psk = clamp(.068 * Math.exp(prs * .03) * Math.exp((76 - u.qp) * .014) * O.sack * D.sack * fast * (g.dn === 3 ? 1.25 : .92), .012, .19);
    const pscr = clamp((u.qm - 58) * .0021, 0, .085) * (D.spy ? .4 : 1);
    const x = G.r();
    if (x < psk) { y = -G.ri(4, 10); const sk = G.wpick([...v.eds, ...v.dts, ...v.lbs, v.ss[0]], p => ({ EDGE: 3.3, DT: 2, LB: d.def === 'blitz' ? 2 : 1, S: d.def === 'blitz' ? .5 : .12 })[p.pos] * Math.pow(Math.max(40, p.pos === 'LB' ? p.sk[3] : p.pos === 'S' ? 60 : p.sk[0]) / 76, 1.7) || .1); const s2 = G.r() < .118 ? G.wpick([...v.eds, ...v.dts, ...v.lbs, v.ss[0]].filter(p => p && p !== sk && !p.ghost), p => ({ EDGE: 3.3, DT: 2, LB: 1, S: .12 })[p.pos] || .1) : null, hf = s2 ? .5 : 1;      // about one sack in eight is split
      sa(sk, 'sk', hf); sa(sk, 'tk'); if (s2) { sa(s2, 'sk', .5); sa(s2, 'tk'); } sa(u.qb, 'sa'); g.ts[op].sk++; txt = (s2 ? G.pick([`${last(sk)} and ${last(s2)} meet at ${last(u.qb)}`, `Sacked. ${last(sk)} and ${last(s2)} split it`, `${last(u.qb)} has nowhere to go, and ${last(sk)} and ${last(s2)} bring him down`]) : G.pick([`${last(sk)} gets home and drops ${last(u.qb)}`, `Sacked. ${last(sk)} beats his man`, `${last(u.qb)} holds it too long and ${last(sk)} is there`])) + ` for a loss of ${-y}.`; big = 'sack'; if (G.r() < .115) { tov = G.r() < .52; sa(sk, 'ff'); if (tov) { txt += ' The ball is out, and the defense has it!'; sa(u.qb, 'fl'); big = 'int'; } else txt += ` The ball is out, but ${G.r() < .4 ? `${last(u.qb)} falls on it` : `${last(saver(u, u.qb))} recovers for the offense`}.`; } kind = 'sack'; }
    else if (x < psk + pscr) { kind = 'run'; y = Math.max(-1, Math.round(4 + Math.abs(G.nrm(0, 6)) * (u.qm / 85))); sa(u.qb, 'ra'); sa(u.qb, 'ry', Math.min(y, 100 - g.yl)); T.ra++; scp = u.qb; txt = `${last(u.qb)} pulls it down and runs for ${y}.`; }
    else {
      const wd = clamp(.15 + O.deep + D.deep * .55 + (u.qd - 77) * .003 + (g.yl > 80 ? -.13 : 0), .015, .4), ws = clamp(.57 + O.short + (g.dist > 9 && g.dn >= 3 ? -.18 : 0), .2, .85), z = G.r(), k = z < wd ? 'd' : z < wd + (1 - wd) * ws ? 's' : 'm';
      const br = D.br ? .5 : 1; const tg = G.wpick([...u.wrs.slice(0, 3).map((p, i) => [p, [1.2, 1, .76][i] * (i ? 1 : br)]), [u.tes[0], k === 'd' ? .35 : .95], [u.rbs[0], k === 's' ? 1.05 : .06], [u.tes[1], .14], [u.rbs[1], k === 's' ? .35 : .02], [u.wrs[3], .22]], a => a[1] * Math.pow(Math.max(45, G.eff(a[0])) / 77, 1.2))[0];
      const cov = D.br && tg === u.wrs[0] ? 5 : 0, rv = (G.eff(tg) + (tg.sk[2] || 70)) / 2, q = k === 'd' ? u.qd : u.qa; const m = (q - 80) * .0022 + (rv - 80) * .0018 + (u.recv - 79) * .0016 - (v.cv + cov - 78) * .0036 + A * .0034 - Math.max(0, prs) * .002;
      const pc = clamp({ s: .75, m: .61, d: .385 }[k] + m + D.comp + (O.comp || 0) - (g.cold ? .025 : 0) + soft - tight(g.yl)[2], .12, .93), pi = clamp({ s: .011, m: .026, d: .05 }[k] * Math.exp((v.cv - 78) * .022 - (u.qi - 79) * .028 + Math.max(0, prs) * .012 - A * .02) * O.int * D.int * (hurry && diff < 0 ? 1.35 : 1), .003, .12), z2 = G.r();
      sa(u.qb, 'pa'); T.pa++; sa(tg, 'tg'); scp = tg; const nm = last(tg);
      if (z2 < pi) { const w = G.wpick([...v.cbs, ...v.ss, v.lbs[0]], p => ({ CB: 1.4, S: 1.2, LB: .55 })[p.pos] * Math.pow((p.sk[3] || 70) / 76, 3) || .1); sa(w, 'in'); sa(w, 'pd'); sa(u.qb, 'pi'); tov = true; big = 'int'; const air = k === 's' ? 6 : k === 'm' ? 14 : 32, rr = G.r() < .5 ? 0 : G.ri(3, 28); g.rety = clamp(100 - (g.yl + air) + rr, 1, 100); kind = 'int'; txt = `Intercepted! ${last(w)} ${G.pick(['jumps the route', 'reads it the whole way', 'comes down with the overthrow', 'undercuts ' + nm])}.`; if (g.rety >= 100 || G.r() < .05) { score(g, op, 6); sa(w, 'dtd'); endDrive(g, 'Interception TD'); T.to++; g.pos = op; g.pend = 'pat'; runoff(g, 10); return say(g, txt + ' He takes it all the way back. Touchdown!', { big: 'td', kind, t: op, sd: `${w.n} interception return` }); } }
      else if (z2 < pi + pc) {
        const ya = clamp(1 + ((tg.sk[5] || 70) - 78) * .009 + A * .008, .65, 1.4), bg = D.big || 1; y = k === 's' ? G.nrm(3.3, 2.2) + Math.max(0, -Math.log(1 - G.r()) * 2.55 * ya) : k === 'm' ? G.nrm(11.4, 2.8) + -Math.log(1 - G.r()) * 3.4 * ya * bg : G.nrm(25, 5) + -Math.log(1 - G.r()) * 8 * ya * bg; y = gone(g, Math.round(y), 1); if (g.yl + y >= 100) y = 100 - g.yl;
        sa(u.qb, 'pc'); sa(u.qb, 'py', y); sa(tg, 'rc'); sa(tg, 'rey', y); T.pc++; T.py += y; const tk = tackler(); if (g.yl + y < 100) sa(tk, 'tk');
        txt = k === 'd' ? G.pick([`${last(u.qb)} launches it, ${nm} runs under it for ${y}`, `Deep shot to ${nm}. He has it for ${y}`]) : k === 'm' ? G.pick([`${last(u.qb)} hits ${nm} over the middle for ${y}`, `${nm} finds the soft spot for ${y}`, `Out route to ${nm}, ${y} yards`]) : y <= 1 ? `Short to ${nm}, and ${last(tk)} is right there` : G.pick([`Quick throw to ${nm} for ${y}`, `${nm} on the slant for ${y}`, `Dump off to ${nm}, ${y} yards`]); txt += '.'; if (y >= 25) big = 'big';
        if (g.yl + y < 100 && G.r() < .0115) { tov = G.r() < .51; sa(tk, 'ff'); if (tov) { sa(tg, 'fl'); txt += ` ${last(tk)} punches it out. Turnover!`; big = 'int'; } else { loose = 1; txt += ` ${last(tk)} punches it out, but ${G.r() < .4 ? `${nm} gets it back` : `${last(saver(u, tg))} falls on it`}.`; } }
      } else { stop = true; kind = 'inc'; const pd = G.r() < .3 ? G.wpick([...v.cbs, ...v.ss, v.lbs[0]], p => p.sk[3]) : null; if (pd) sa(pd, 'pd'); txt = pd ? `${last(pd)} breaks up the throw to ${nm}.` : G.pick([`Incomplete, looking for ${nm}.`, `Thrown away under pressure.`, `Off the hands of ${nm}.`, `Overthrown for ${nm}.`]); }
    }
  } else {                                                      // ---- run
    const wr = WRUN(g, diff), sweep = wr === 'WR', snk = !wr && g.dist <= 1 && !u.qb.ghost && G.r() < Math.min(.85, SNK[g.dn - 1] * snkQ(u.qb)), qr = snk || !wr && g.dist > 1 && u.qm > 80 && G.r() < (u.qm - 74) * .011, c = sweep ? G.wpick(u.wrs, p => Math.pow(1.1, p.sk[5] - 70) * (p === u.wrs[0] ? .6 : 1)) : wr ? u.tes[0] : qr ? u.qb : G.r() < .7 ? u.rbs[0] : u.rbs[1], cr = sweep ? (c.sk[0] + c.sk[5]) / 2 : wr ? 79 : qr ? u.qm : G.eff(c); scp = c; const e = (u.rb - v.rs) * .036 + (cr - 79) * .024 + A * .035 + O.run + D.run + (O.slow && D.run > .2 ? .2 : 0);
    y = sweep ? G.nrm(4.1 + e - tight(g.yl)[1], 4.3) : G.nrm((wr ? 2.4 : 3.32) + e - tight(g.yl)[1], wr ? 1.8 : 2.6); if (G.r() < clamp(.115 + e * .028 + ((c.sk[0] || 70) - 78) * .002, .03, .26)) y += -Math.log(1 - G.r()) * 9.5; y = gone(g, Math.max(-5, Math.round(y))); if (g.dist <= 1 && y < 1 && G.r() < (g.yl >= 98 ? .25 : .5)) y = 1; if (snk) y = G.r() < clamp((g.yl >= 99 ? .6 : g.dn === 1 ? .62 : .81) + e * .05, .35, .95) ? G.r() < .045 ? G.ri(6, 18) : G.wpick([1, 2, 3, 4], k => [26, 49, 15, 5][k - 1]) : G.r() < .88 ? 0 : -1; if (!snk && g.dist <= 3 && y >= g.dist && y < 12 && G.r() < SHORT[g.dn - 1][Math.max(1, g.dist) - 1]) y = G.r() < .3 ? g.dist - 1 : Math.min(g.dist - 1, G.ri(-1, 1)); if (g.yl + y >= 100) y = 100 - g.yl; if (g.yl + y <= 0) y = -g.yl;
    sa(c, 'ra'); sa(c, 'ry', y); T.ra++; T.ry += y; const tk = tackler(); if (g.yl + y < 100) sa(tk, 'tk'); const nm = last(c);
    txt = snk && y <= 0 ? G.pick([`${nm} tries to sneak it and gets nothing. ${last(tk)} is in the pile`, `The sneak is stuffed. ${last(tk)} stops ${nm}`]) + (y < 0 ? ` for a loss of ${-y}` : '') : y < 0 ? sweep ? `${last(tk)} blows up the jet sweep to ${nm}, loss of ${-y}` : `${last(tk)} meets ${nm} in the backfield, loss of ${-y}` : y === 0 ? `${nm} is stuffed by ${last(tk)}` : y >= 15 ? sweep ? G.pick([`${nm} turns the corner on the jet sweep and goes for ${y}`, `End around to ${nm}, and he is loose for ${y}`]) : G.pick([`${nm} breaks through the second level for ${y}`, `${nm} bounces it outside and picks up ${y}`]) : sweep ? G.pick([`${nm} takes the jet sweep for ${y}`, `Handoff to ${nm} in motion, he gets ${y}`, `End around to ${nm} for ${y}`]) : snk ? y < 6 ? G.pick([`${nm} sneaks it behind his center for ${y}`, `Quarterback sneak, and ${nm} gets ${y}`, `${nm} keeps it and pushes the pile for ${y}`]) : `${nm} fakes the sneak, pops outside and runs for ${y}` : wr ? g.dist <= 1 ? `${nm} lines up under center and sneaks for ${y}` : `Handoff to the tight end, ${nm} for ${y}` : G.pick([`${nm} for ${y}`, `${nm} up the gut for ${y}`, `${nm} off tackle for ${y}`, `${nm} follows his blocks for ${y}`]); txt += '.'; if (y >= 18) big = 'big';
    if (g.yl + y < 100 && G.r() < .0157) { tov = G.r() < .42; sa(tk, 'ff'); if (tov) { sa(c, 'fl'); txt += ` ${last(tk)} strips it. Defense recovers!`; big = 'int'; } else { loose = 1; txt += ` ${last(tk)} strips it, but ${G.r() < .4 ? `${nm} gets it back` : `${last(saver(u, c))} falls on it`}.`; } }
  }
  if (kind === 'run' && !txt.includes('pulls')) { } else if (kind === 'run') T.ry += Math.min(y, 100 - g.yl);
  if (g.yl + y > 100) y = 100 - g.yl;
  const e0 = { from: g.yl, y, kind, big, dn: g.dn, dist: g.dist };
  // Getting out of bounds stops the clock in the last 2 minutes of the half and the last 5 of the game. Teams in a hurry work the sideline, more so with no timeouts (real plays, 2021 to 2026).
  if (!stop && !tov && !loose && !go4 && kind !== 'sack' && kind !== 'int' && g.yl + y < 100 && g.yl + y > 0 && (g.q === 2 && g.clk <= 120 || g.q === 4 && g.clk <= 300 || g.q >= 5 && g.clk <= 300)) {
    const fast = hurry && (g.clk <= 120 || g.q >= 5), scr = txt.includes('pulls it down'), po = kind === 'pass' ? fast ? g.to[t] ? .29 : .36 : hurry ? .19 : .15 : scr ? (fast ? .42 : bleed || sit ? .1 : .3) : fast ? .13 : bleed || sit ? .03 : .08;
    if (G.r() < po) { stop = true; if (hurry) txt = txt.replace('on the slant for', 'on a quick out for').replace('over the middle for', 'by the sideline for').replace('up the gut', 'around the edge').replace(/\.$/, '') + (scr ? ' and gets out of bounds.' : G.pick([', and he gets out of bounds.', ' and steps out to stop the clock.'])); }
  }
  let tm = stop ? G.ri(5, 8) : hurry ? diff < 0 && g.q >= 4 && g.clk <= 60 ? G.ri(11, 19) : G.ri(14, 23) : bleed || sit ? G.ri(41, 45) : O.fast ? G.ri(28, 37) : O.slow ? G.ri(39, 46) : G.ri(36, 45);
  let useTO = '';                                                // whose timeout stops the clock after this play. Only spent if the play leaves it running.
  const mineD = g.usr === op && g.watch && S.U.role === 'hc', soon = warnDue(g) && g.clk > 120 && g.clk < WARN_SOON;
  if (!stop && !mineD && g.to[op] > 0 && !soon && (bleed && g.clk < 150 || !bleed && G.r() < saveTO(g, g.yl + y, diff, y >= g.dist ? 0 : g.dn, g.dist - y))) { useTO = op; tm = 7; }
  else if (sit && !stop && g.clk - tm < 4) { if (g.to[t] > 0) { useTO = t; tm = Math.max(4, g.clk - 3); } else tm = Math.max(5, Math.min(tm, g.clk - 8)); }   // leave time for the kick
  if (hurry && g.to[t] > 0 && g.clk < 60 && !stop && !useTO) { useTO = t; tm = 7; }
  else if (hurry && !stop && g.clk > 7 && g.clk <= 24 && 117 - g.yl - y <= 60 && (g.q === 2 || diff <= 0 && diff >= -3) && G.r() < .8) tm = Math.min(tm, g.clk - 3);   // out of bounds or a spike to leave time for the kick
  // you are on defense and just stopped them on second or third down late in the half, or late in a tied game: you can save time for a drive of your own.
  // Facing a punt, an offense never stops the clock for you. It lets the play clock run down.
  const held = !stop && !tov && !loose && g.dn > 1 && g.dn < 4 && y < g.dist && g.yl + y > 0 && (g.q === 2 || diff === 0 && (g.q === 4 || g.q >= 5 && !g.pl)) && g.clk <= (g.dn === 3 ? 190 : 126);
  if (held && !sit && g.dn === 3 && 117 - g.yl - y > 62 && useTO !== op) { useTO = ''; tm = G.ri(37, 43); }
  const lateD = held && mineD && g.to[op] > 0 && useTO !== t;
  if (kind !== 'int') { T.yds += y; if (g.dr) g.dr.yds += y; }
  injure(g, u, v);
  if (tov) {
    const at = kind === 'int' ? g.rety : clamp(100 - (g.yl + y), 1, 99); runoff(g, Math.min(tm, 9)); T.to++; const ev = say(g, txt, { ...e0 }); g.yl = clamp(g.yl + y, 1, 99); endDrive(g, kind === 'int' ? 'Interception' : 'Fumble'); g.mom = clamp(g.mom + (op === g.home ? 1 : -1) * .6, -2, 2); if (otCheck(g)) return finish(g); newDrive(g, op, at); return ev;
  }
  if (g.yl + y >= 100) {
    if (kind === 'pass') { sa(u.qb, 'pt'); } score(g, t, 6); runoff(g, 7); if (scp) sa(scp, kind === 'pass' ? 'ret' : 'rt'); T.fd++; g.yl = 100; g.pend = 'pat'; const ev = say(g, txt.replace(/\.$/, '') + '. Touchdown!', { ...e0, big: 'td', sd: scp ? `${scp.n} ${100 - e0.from}-yard ${kind === 'pass' ? `catch from ${u.qb.n}` : 'run'}` : '' }); return ev;
  }
  if (g.yl + y <= 0) { score(g, op, 2); endDrive(g, 'Safety'); g.pend = { fk: t }; runoff(g, 8); return say(g, txt + ' Safety!', { ...e0, big: 'int' }); }
  g.yl += y; const live = stop ? tm : Math.min(tm, G.ri(5, 7)), ask = !stop && (g.q === 4 || lateD) && g.usr === op && g.watch && S.U.role === 'hc' && (diff > 0 && diff <= 16 && g.clk - live < 240 || diff <= 0 && diff >= -2 && g.yl >= 62 && g.clk - live <= 120 || lateD && g.clk - live > 12) && g.to[op] > 0 && g.clk - live > 5; let hold = 0;
  if (ask) { runoff(g, live); hold = tm - live; if (g.clk > 120 && warnDue(g)) hold = Math.min(hold, g.clk - 120); hold = Math.min(hold, g.clk); if (g.clk <= 120 && warnDue(g)) hold = 0; if (hold < 8) { runoff(g, hold); hold = 0; } } else runoff(g, tm, live);
  g.oto = ''; if (useTO && !(g.dn === 4 && y < g.dist) && g.clk > 0) { if (hold) g.oto = useTO; else { g.to[useTO]--; if (useTO === op && g.dr) g.dr.dto = 1; txt += ` ${S.T[useTO].nick} use a timeout.`; } }
  g.run = !stop && tm > 9;
  if (y >= g.dist) { if (g.dr) g.dr.dto = 0; if (g.dn === 3) T.td3++; g.dn = 1; g.dist = Math.min(10, 100 - g.yl); T.fd++; txt += e0.dn >= 3 ? ' First down.' : ''; }
  else { g.dist -= y; g.dn++; if (g.dn > 4) { const ev = say(g, txt + ' Turnover on downs.', { ...e0, big: 'int' }); endDrive(g, 'Downs'); if (otCheck(g)) return finish(g); newDrive(g, op, 100 - g.yl); return ev; } }
  g.hold = hold; return say(g, txt, e0);
}
// How often each position gets hurt badly enough to miss a game (percent of games, players on the field half the time or more) and how long they miss.
// From NFL snap counts, injury reports and rosters, 2021 to 2025, with small samples pulled toward the average.
const HURT_PLAY = .0225, HURT = { QB: 4.1, RB: 2.9, WR: 3.5, TE: 2.8, OT: 4, OG: 3, C: 3.5, EDGE: 2.4, DT: 2.4, LB: 3.1, CB: 4.4, S: 3.8 };
const missWeeks = () => { const z = G.r(); return z < .24 ? 0 : z < .53 ? 1 : z < .68 ? 2 : z < .76 ? 3 : z < .85 ? G.ri(4, 5) : z < .895 ? G.ri(6, 8) : z < .925 ? G.ri(9, 16) : G.ri(18, 36); };   // 0 is a knock: out today, back next week
function injure(g, u, v) {
  if (G.r() > HURT_PLAY) return; const t = G.r() < .5 ? g.pos : opp(g, g.pos), w = t === g.pos ? u : v, me = t === S.U.team, pool = t === g.pos ? [u.qb, ...u.rbs, ...u.wrs.slice(0, 3), ...u.tes.slice(0, 1), ...u.ol] : [...v.eds, ...v.dts, ...v.lbs, ...v.cbs, ...v.ss];
  const p = G.wpick(pool, x => x.ghost || x.gi ? 0 : (HURT[x.pos] || 2) * (x === u.rbs[1] || x === v.eds[2] || x === v.dts[2] || x === v.lbs[2] ? .5 : 1) * (G.age(x) > 30 ? 1.25 : 1) * (x.tr && x.tr.includes('Ironman') ? .45 : 1)); if (!p || p.ghost) return; if (G.r() > (me ? .8 + S.U.injRisk + (S.U.m.fatigue - 40) * .006 : .8)) return;
  const wk = missWeeks(), ij = G.injPick(p, wk), pt = ij[4]; p.gi = wk; p.ij = ij[0]; g.hurt.push({ i: p.i, n: p.n, pos: p.pos, t, wk, ij: p.ij });
  p.inj = wk + 1; const nu = dayUnits(g, t); g.S[t].u = nu; g.log.push({ type: 'play', kind: 'inj', q: g.q, clk: mmss(g.clk), t, txt: `${p.n} (${p.pos}, ${S.T[t].nick}) ${pt === 'head' ? 'is being checked for a concussion and heads inside' : p.ij === 'cramps' ? 'is cramping up and heads inside' : `goes down with ${/^[aeA]/.test(pt) ? 'an' : 'a'} ${{ ribs: 'rib', core: 'abdominal' }[pt] || pt} injury and heads inside`}.`, sc: { ...g.sc }, big: 'inj' });
}
// Post-game: move game stats into season stats, apply injuries, results
G.settle = g => {
  const a = g.away, h = g.home, A = S.T[a], H = S.T[h], sa_ = g.sc[a], sh = g.sc[h];
  if (!g.pl) { const w = sa_ > sh ? 1 : sa_ < sh ? -1 : 0; const f = (T, O, s, x) => { if (s > 0) T.w++; else if (s < 0) T.l++; else T.t2++; if (T.div === O.div && T.conf === O.conf) { if (s > 0) T.dw++; else if (s < 0) T.dl++; } if (T.conf === O.conf) { if (s > 0) T.cw++; else if (s < 0) T.cl++; } T.stk = s === 0 ? 0 : Math.sign(T.stk) === s ? T.stk + s : s; }; f(A, H, w); f(H, A, -w); A.pf += sa_; A.pa += sh; H.pf += sh; H.pa += sa_; }
  G.snFix(); G.snCount(g);
  for (const t of [a, h]) for (const p of G.irs(t)) p.ir.n++;
  if (!g.pl) for (const t of [a, h]) for (const i of g.gd[t].el) { const p = S.P[i]; p.elv = (p.elv || 0) + 1; G.addDead(t, S.year, G.minSal(p.ex) / 18); }       // one week of minimum pay counts on the cap
  if (!S.gr || S.gr.y !== S.year) { S.gr = { y: S.year, l: [] }; for (const p of G.all()) delete p.gl; }
  S.gr.l.push([g.pl ? 19 + S.pr : S.week, a, h, sa_, sh]);
  for (const [t, T] of [[a, A], [h, H]]) {
    const s = g.ts[t], q = T.ss; const o = g.ts[t === a ? h : a]; if (!g.pl) { q.g++; q.o += s.yds; q.d += o.yds; q.to += o.to - s.to; q.gv = (q.gv || 0) + s.to; q.tw = (q.tw || 0) + o.to; q.gg = (q.gg || 0) + 1; q.sk += s.sk; }
    const u = g.S[t].u, st = new Set([u.qb, u.rbs[0], ...u.wrs.slice(0, 3), u.tes[0], ...u.ol, ...u.eds.slice(0, 2), ...u.dts.slice(0, 2), ...u.lbs.slice(0, 2), ...u.cbs.slice(0, 3), ...u.ss, u.k, u.pu]);
    for (const p of G.ros(t).concat(G.pss(t))) { const on = st.has(p); if (p.gs || on) { const z = g.pl ? (p.pst = p.pst || {}) : (p.st = p.st || {}); z.g = (z.g || 0) + 1; if (on) z.gs = (z.gs || 0) + 1; for (const k in p.gs || {}) z[k] = k === 'lg' ? Math.max(z[k] || 0, p.gs[k]) : (z[k] || 0) + p.gs[k]; G.glAdd(p, S.gr.l.length - 1, t === h); } delete p.gi; }
  }
};
// Every player's game log for the season. Each game is stored as a short piece of text (game number, h or a for home or away, then his numbers in the order below) so 15,000 stat lines barely grow the save.
const GLD = ['tk', 'sk', 'in', 'pd', 'ff', 'dtd', 'rtd'], GLK = { QB: ['pc', 'pa', 'py', 'pt', 'pi', 'sa', 'ry', 'rt', 'fl'], RB: ['ra', 'ry', 'rt', 'rc', 'rey', 'ret', 'fl', 'rtd'], WR: ['tg', 'rc', 'rey', 'ret', 'ry', 'rt', 'fl', 'rtd'], TE: ['tg', 'rc', 'rey', 'ret', 'ry', 'rt', 'fl'], EDGE: GLD, DT: GLD, LB: GLD, CB: GLD, S: GLD, K: ['fgm', 'fga', 'lg', 'xm', 'xa'], P: ['pn', 'pyd', 'p20'] };
G.glAdd = (p, i, home) => { const v = (GLK[p.pos] || []).map(k => (p.gs || {})[k] || '').join(',').replace(/,+$/, ''); p.gl = (p.gl ? p.gl + ';' : '') + i + (home ? 'h' : 'a') + v; };
G.glog = p => { if (!p.gl || !S.gr || S.gr.y !== G.statY()) return []; return p.gl.split(';').map(x => { const m = /^(\d+)([ha])(.*)$/.exec(x), g = m && S.gr.l[m[1]]; if (!g) return null; const home = m[2] === 'h', v = m[3].split(','), s = {}; (GLK[p.pos] || []).forEach((k, j) => { s[k] = +v[j] || 0; }); return { w: g[0], home, t: home ? g[2] : g[1], o: home ? g[1] : g[2], us: home ? g[4] : g[3], th: home ? g[3] : g[4], s }; }).filter(Boolean); };
G.top = (g, t) => { // box-score leaders
  const r = G.ros(t).concat(G.pss(t)).filter(p => p.gs), b = k => r.filter(p => p.gs[k]).sort((x, y) => y.gs[k] - x.gs[k]); return { pass: b('pa').slice(0, 1), rush: b('ry').slice(0, 2), rec: b('rey').slice(0, 3), def: r.filter(p => DEFP.includes(p.pos)).sort((x, y) => ((y.gs.sk || 0) * 3 + (y.gs.in || 0) * 4 + (y.gs.tk || 0) * .6 + (y.gs.ff || 0) * 2) - ((x.gs.sk || 0) * 3 + (x.gs.in || 0) * 4 + (x.gs.tk || 0) * .6 + (x.gs.ff || 0) * 2)).slice(0, 3) };
};
G.statline = (s, pos) => {
  const a = []; if (s.pa) a.push(`${s.pc || 0}/${s.pa}, ${s.py || 0} yds, ${s.pt || 0} TD, ${s.pi || 0} INT`); if (s.ra && (pos !== 'QB' || (s.ry || 0) > 15)) a.push(`${s.ra} car, ${s.ry || 0} yds${s.rt ? ', ' + s.rt + ' TD' : ''}`); if (s.rc) a[pos === 'WR' || pos === 'TE' ? 'unshift' : 'push'](`${s.rc} rec, ${s.rey || 0} yds${s.ret ? ', ' + s.ret + ' TD' : ''}`);
  if (s.tk || s.sk || s.in) { const d = []; if (s.tk) d.push(s.tk + ' tkl'); if (s.sk) d.push(s.sk + ' sack' + (s.sk > 1 ? 's' : '')); if (s.in) d.push(s.in + ' INT'); if (s.ff) d.push(s.ff + ' FF'); if (s.pd) d.push(s.pd + ' PD'); a.push(d.join(', ')); } if (s.fga) a.push(`${s.fgm || 0}/${s.fga} FG`); if (s.pn) a.push(`${s.pn} punts, ${R1(s.pyd / s.pn)} avg${s.p20 ? `, ${s.p20} inside the 20` : ''}`); if (!a.length && s.gs) a.push(s.gs + ' starts'); return a.join('; ');
};
