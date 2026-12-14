// EdgeLab server. Node 18+, no dependencies.  node server.js
// GET /api/:sport  ->  {teams, players[{name,team,pos,avg}], stints, defense, lines, meta}
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SPORTS, median, demo} from './lib.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 3000;
const KEY = process.env.ODDS_API_KEY || '';
const MAX_EVENTS = +process.env.MAX_EVENTS || 6;      // each event x market costs Odds API credits
const TTL = (+process.env.CACHE_MINUTES || 10) * 60e3;  // cache so refreshes don't burn credits
const ODDS = 'https://api.the-odds-api.com/v4';
const cache = new Map();

const getJSON = async url => {
  const r = await fetch(url, {signal: AbortSignal.timeout(12000)});
  if (!r.ok) throw new Error(r.status+' from '+new URL(url).host);
  return r.json();
};
const cached = async (k, fn) => {
  const hit = cache.get(k);
  if (hit && Date.now()-hit.t < TTL) return hit.v;
  const v = await fn(); cache.set(k, {t:Date.now(), v}); return v;
};

// Your pipeline's output lives in data/<sport>.json (same shape as the API response). Falls back to demo data.
async function base(sport) {
  if (!process.env.DEMO) try { return {...JSON.parse(await fs.readFile(path.join(DIR,'data',sport+'.json'),'utf8')), source:'data/'+sport+'.json'}; } catch {}
  return {...demo(sport), source:'demo'};
}

// Median Over line across bookmakers for each player and stat.
async function liveLines(sport) {
  if (!KEY) return {lines:{}, note:'Set ODDS_API_KEY to pull live prop lines.'};
  const cfg = SPORTS[sport], mk = Object.keys(cfg.markets).join(','), pts = {}, errs = [];
  const events = (await getJSON(`${ODDS}/sports/${cfg.odds}/events?apiKey=${KEY}`)).slice(0, MAX_EVENTS);
  for (const ev of events) {
    try {
      const d = await getJSON(`${ODDS}/sports/${cfg.odds}/events/${ev.id}/odds?apiKey=${KEY}&regions=us&markets=${mk}&oddsFormat=american`);
      for (const b of d.bookmakers||[]) for (const m of b.markets||[]) for (const o of m.outcomes||[])
        if (o.name==='Over' && o.description && o.point!=null) (pts[o.description+'|'+cfg.markets[m.key]] ||= []).push(o.point);
    } catch (e) { errs.push(e.message); }
  }
  const lines = Object.fromEntries(Object.entries(pts).map(([k,v])=>[k, median(v)]));
  return {lines, note: errs.length ? errs.length+' event(s) failed: '+errs[0] : ''};
}

const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const send = (res, code, body, type='application/json') => { res.writeHead(code, {'content-type':type}); res.end(typeof body==='string'||Buffer.isBuffer(body) ? body : JSON.stringify(body)); };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), m = url.pathname.match(/^\/api\/([^/]+)$/);
    if (url.pathname === '/health') return send(res, 200, {ok:true, odds:!!KEY, demo:!!process.env.DEMO});
    if (m) {
      const sport = Object.keys(SPORTS).find(s => s.toLowerCase()===decodeURIComponent(m[1]).toLowerCase());
      if (!sport) return send(res, 404, {error:'Unknown sport. Use: '+Object.keys(SPORTS).join(', ')});
      const out = await cached(sport, async () => {
        const b = await base(sport), live = await liveLines(sport).catch(e => ({lines:{}, note:'Odds fetch failed: '+e.message}));
        const {source, ...rest} = b;
        return {...rest, lines:{...(b.lines||{}), ...live.lines}, meta:{sport, source, liveLines:Object.keys(live.lines).length, note:live.note, generated:new Date().toISOString()}};
      });
      return send(res, 200, out);
    }
    const file = path.join(DIR, 'public', url.pathname==='/' ? 'index.html' : url.pathname);
    if (!file.startsWith(path.join(DIR,'public'))) return send(res, 403, 'Forbidden', 'text/plain');
    send(res, 200, await fs.readFile(file), MIME[path.extname(file)] || 'application/octet-stream');
  } catch (e) { send(res, e.code==='ENOENT' ? 404 : 500, {error:e.message}); }
}).listen(PORT, () => console.log(`EdgeLab on http://localhost:${PORT}  (odds: ${KEY?'live':'off, set ODDS_API_KEY'}${process.env.DEMO?', demo':''})`));
