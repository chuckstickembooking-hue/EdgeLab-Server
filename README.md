# EdgeLab server

Serves the EdgeLab app and a JSON API it can load with one tap (Data tab, **Load from server**).

## Run
    ODDS_API_KEY=your_key node server.js     # live prop lines
    DEMO=1 node server.js                    # no key, seeded demo league
Open http://localhost:3000, go to **Data**, tap **Load from server**.

## What it does
- `GET /api/NBA` (also NCAAB, NFL, NCAAF, NHL, MLB, Soccer) returns `teams, players, stints, defense, lines, meta`.
- **Lines:** median Over line across US books from The Odds API (the-odds-api.com). Needs a key. Each event and market costs credits, so results are cached (`CACHE_MINUTES`, default 10) and capped (`MAX_EVENTS`, default 6).
- **Players, stints, defense:** read from `data/<sport>.json` if present, else demo data. Build that file from your play-by-play and box-score feed with the helpers in `lib.js`:
  - `stintsFromSnapshots(snaps)` turns lineup snapshots (`{home, away, diff}` at every sub) into RAPM stints.
  - `defenseFromBoxscores(rows)` turns `{opp, pos, stat, value}` rows into allowed-vs-average factors.
  - Players can carry `avg: {"PTS": 24.1}` for real season or recent-form baselines.
- Prop lines are keyed `"Player Name|STAT"`, so player names in your data must match the odds feed.

## Notes
- Check your data provider's terms before redistributing stats or odds.
- Props are priced from your model, not a guarantee. Bet responsibly.
