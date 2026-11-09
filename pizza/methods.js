// חישובי שיטות הבחירה. ערכי הצבעה: יחיד "olives", אישור "olives,corn", דירוג "olives>corn>tuna"

export const parseList = v => (typeof v === 'string' && v ? v.split(/[,>]/).filter(Boolean) : []);

// רוב יחסי: ספירה של בחירה יחידה
export function plurality(votes, ids) {
  const t = Object.fromEntries(ids.map(i => [i, 0]));
  let total = 0;
  Object.values(votes).forEach(v => { if (v in t) { t[v]++; total++; } });
  return { tally: t, total, ranking: rank(t) };
}

// הצבעת אישור: כל בוחר מסמן כמה שרוצה
export function approval(votes, ids) {
  const t = Object.fromEntries(ids.map(i => [i, 0]));
  let voters = 0;
  Object.values(votes).forEach(v => {
    const l = [...new Set(parseList(v))].filter(i => i in t);
    if (l.length) { voters++; l.forEach(i => t[i]++); }
  });
  return { tally: t, voters, ranking: rank(t) };
}

// קול נייד / הצבעה מדורגת (IRV): מוחקים כל פעם את האחרון ומעבירים את קולותיו להעדפה הבאה
export function irv(votes, ids) {
  const ballots = Object.values(votes).map(v => parseList(v).filter(i => ids.includes(i))).filter(b => b.length);
  const alive = new Set(ids);
  const rounds = [];
  let prevOwner = null;
  for (let guard = 0; guard < ids.length + 1; guard++) {
    const t = Object.fromEntries([...alive].map(i => [i, 0]));
    const owner = ballots.map(b => b.find(i => alive.has(i)) || null);
    owner.forEach(o => { if (o) t[o]++; });
    const active = owner.filter(Boolean).length;
    const need = Math.floor(active / 2) + 1;
    // מאיפה הגיעו הקולות שעברו בסבב הזה
    const gained = Object.fromEntries([...alive].map(i => [i, 0]));
    let exhausted = 0;
    if (prevOwner) owner.forEach((o, k) => {
      if (prevOwner[k] !== o) { if (o) gained[o]++; else if (prevOwner[k]) exhausted++; }
    });
    const r = rank(t);
    const round = { tally: t, active, need, gained, exhausted, eliminated: null, winner: null };
    rounds.push(round);
    if (!active) break;
    if (t[r[0]] >= need || alive.size === 1) { round.winner = r[0]; break; }
    // מחיקת האחרון (שוויון: זה שקיבל פחות בסבב הראשון, ואחר כך לפי סדר הרשימה)
    const min = Math.min(...[...alive].map(i => t[i]));
    const low = [...alive].filter(i => t[i] === min);
    const first = rounds[0].tally;
    low.sort((a, b) => (first[a] ?? 0) - (first[b] ?? 0) || ids.indexOf(b) - ids.indexOf(a));
    // מי שלא קיבל אף קול נמחק בבת אחת; אחרת נמחק רק האחרון
    round.eliminated = min === 0 ? low : [low[0]];
    round.eliminated.forEach(i => alive.delete(i));
    prevOwner = owner;
  }
  return { rounds, ballots: ballots.length, winner: rounds.length ? rounds[rounds.length - 1].winner : null };
}

// מנצח ראש-בראש (קונדורסה) מתוך הדירוגים: מי שמנצח כל אחד אחר בהתמודדות ישירה
export function condorcet(votes, ids) {
  const ballots = Object.values(votes).map(v => parseList(v));
  const pos = (b, i) => { const k = b.indexOf(i); return k < 0 ? Infinity : k; };
  const beats = (a, c) => {
    let x = 0, y = 0;
    ballots.forEach(b => { const pa = pos(b, a), pc = pos(b, c); if (pa < pc) x++; else if (pc < pa) y++; });
    return x > y;
  };
  const listed = ids.filter(i => ballots.some(b => b.includes(i)));
  return listed.find(a => listed.every(c => c === a || beats(a, c))) || null;
}

// ייצוג יחסי: חלוקת הפיצה למשולשים, עם אחוז חסימה של משולש אחד
export function proportional(tally, slices) {
  const total = Object.values(tally).reduce((s, x) => s + x, 0);
  const threshold = 1 / slices;
  const passed = Object.keys(tally).filter(i => total && tally[i] / total >= threshold && tally[i] > 0);
  const passedVotes = passed.reduce((s, i) => s + tally[i], 0);
  const seats = Object.fromEntries(passed.map(i => [i, 0]));
  if (passedVotes) {
    // שארית גדולה ביותר
    const quota = passedVotes / slices;
    const rem = passed.map(i => { seats[i] = Math.floor(tally[i] / quota); return [i, tally[i] / quota - seats[i]]; });
    let left = slices - Object.values(seats).reduce((s, x) => s + x, 0);
    rem.sort((a, b) => b[1] - a[1] || tally[b[0]] - tally[a[0]]);
    for (let k = 0; left > 0; k = (k + 1) % rem.length, left--) seats[rem[k][0]]++;
  }
  const wasted = total ? (total - passedVotes) / total : 0;
  return { seats, threshold, wasted, total };
}

// מחוזות: חלוקת הבוחרים ל-3 מחוזות, בכל מחוז מנצח אחד, ומי שניצח בהכי הרבה מחוזות לוקח הכול
export function districts(votes, ids, n, seed) {
  const uids = Object.keys(votes).filter(u => ids.includes(votes[u]));
  const shuffled = shuffle(uids, seed);
  const groups = Array.from({ length: n }, () => []);
  shuffled.forEach((u, k) => groups[k % n].push(u));
  const res = groups.map(g => {
    const t = Object.fromEntries(ids.map(i => [i, 0]));
    g.forEach(u => t[votes[u]]++);
    const r = rank(t);
    return { size: g.length, tally: t, winner: g.length ? r[0] : null, tie: g.length && t[r[0]] === t[r[1]] };
  });
  const wins = {};
  res.forEach(d => { if (d.winner) wins[d.winner] = (wins[d.winner] || 0) + 1; });
  const overall = plurality(votes, ids).ranking;
  const top = Object.keys(wins).sort((a, b) => wins[b] - wins[a]);
  return { districts: res, wins, winner: top[0] || null, popularWinner: overall[0] };
}

export function rank(t) { return Object.keys(t).sort((a, b) => t[b] - t[a]); }

function shuffle(arr, seed) {
  const a = arr.slice().sort();
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
