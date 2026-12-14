// Sport config, demo data and helpers for turning raw feeds into EdgeLab JSON.
export const SPORTS = {
  NBA:   {odds:'basketball_nba',      n:5,  pos:['PG','SG','SF','PF','C'],        markets:{player_points:'PTS',player_rebounds:'REB',player_assists:'AST',player_threes:'3PM'}},
  NCAAB: {odds:'basketball_ncaab',    n:5,  pos:['G','G','F','F','C'],            markets:{player_points:'PTS',player_rebounds:'REB',player_assists:'AST',player_threes:'3PM'}},
  NFL:   {odds:'americanfootball_nfl',  n:11, pos:['QB','RB','WR','TE','CB'],     markets:{player_pass_yds:'Pass Yds',player_rush_yds:'Rush Yds',player_reception_yds:'Rec Yds',player_receptions:'Rec'}},
  NCAAF: {odds:'americanfootball_ncaaf',n:11, pos:['QB','RB','WR','TE','CB'],     markets:{player_pass_yds:'Pass Yds',player_rush_yds:'Rush Yds',player_reception_yds:'Rec Yds',player_receptions:'Rec'}},
  NHL:   {odds:'icehockey_nhl',       n:5,  pos:['C','LW','RW','D','G'],          markets:{player_shots_on_goal:'SOG',player_points:'Pts',player_total_saves:'Saves'}},
  MLB:   {odds:'baseball_mlb',        n:9,  pos:['SP','C','IF','OF','DH'],        markets:{pitcher_strikeouts:'Ks',batter_hits:'Hits',batter_total_bases:'TB'}},
  Soccer:{odds:'soccer_epl',          n:11, pos:['GK','DF','MF','FW'],            markets:{player_shots:'Shots',player_shots_on_target:'SOT'}}
};

export const median = a => { const s = [...a].sort((x,y)=>x-y), m = s.length>>1; return s.length ? (s.length%2 ? s[m] : (s[m-1]+s[m])/2) : null; };

// Lineup snapshots in game order -> stints. Each snapshot: {home:[playerIdx], away:[playerIdx], diff: homeScore-awayScore}.
// Push a snapshot at every substitution and one at the final whistle.
export function stintsFromSnapshots(snaps) {
  const out = []; let cur = null;
  for (const s of snaps) {
    const key = [...s.home].sort()+'|'+[...s.away].sort();
    if (cur && cur.key !== key) { out.push({h:cur.h, a:cur.a, y:s.diff-cur.d0}); cur = null; }
    if (!cur) cur = {key, h:s.home, a:s.away, d0:s.diff};
  }
  return out;
}

// Box-score rows -> "allowed vs league average" factors. Row: {opp, pos, stat, value}.
export function defenseFromBoxscores(rows) {
  const lg = {}, tm = {};
  for (const r of rows) {
    const k = r.pos+'|'+r.stat;
    (lg[k] ||= []).push(r.value);
    ((tm[r.opp] ||= {})[k] ||= []).push(r.value);
  }
  const avg = a => a.reduce((s,v)=>s+v,0)/a.length, out = {};
  for (const [t, ks] of Object.entries(tm)) { out[t] = {}; for (const [k, v] of Object.entries(ks)) out[t][k] = +(avg(v)/avg(lg[k])).toFixed(3); }
  return out;
}

// Seeded demo league so the app works with no keys or data files.
export function demo(sport) {
  const c = SPORTS[sport];
  let a = [...sport].reduce((h,ch)=>Math.imul(31,h)+ch.charCodeAt(0)|0, 7);
  const R = () => { a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const g = () => Math.sqrt(-2*Math.log(R()||1e-9))*Math.cos(6.2832*R());
  const teams = ['ATL','BOS','CHI','DEN','HOU','LAX','MIA','NYC'], players = [], imp = [];
  teams.forEach((t,ti) => { for (let k=0;k<14;k++) { players.push({name:t+' #'+(k+1), team:ti, pos:c.pos[k%c.pos.length]}); imp.push(g()*2); } });
  const stints = [];
  for (let k=0;k<1800;k++) {
    const h = Math.floor(R()*8); let b = Math.floor(R()*8); if (b===h) b=(b+1)%8;
    const pick = t => players.map((p,i)=>i).filter(i=>players[i].team===t).sort(()=>R()-.5).slice(0,c.n);
    const H = pick(h), A = pick(b);
    stints.push({h:H, a:A, y:H.reduce((s,i)=>s+imp[i],0)-A.reduce((s,i)=>s+imp[i],0)+g()*7});
  }
  return {teams, players, stints, defense:{}, lines:{}};
}
