# Hot Seat

A free football coach and GM career game that runs in your browser. You get 20 seasons, starting in Week 1 of 2026, with real rosters, real contract structures and an owner who reads the standings.

**Play:** https://gannon07.github.io/hot-seat/

- **Two careers:** head coach and GM with full control, or coach only, starting as a head coach or coordinator and moving up or down from there.
- **Full salary cap:** bonus proration, dead money, restructures, void years, tags, tag-and-trade, rollover.
- **Trades that make sense:** tanking teams want picks, contenders pay for expiring players, and the money has to fit.
- **522 events** in the locker room, the press room, the owner's suite and the front office.
- **Game days** on a live drive tracker, with a few calls that are yours to make.
- **Grades every year** for the coach and the GM, and a career page at the end.

## Saves

Careers save in your browser. Use Settings, then Download save, to back one up or move it to another device.

## Running it yourself

There is no build step. Serve the folder with any static server, for example `python3 -m http.server`, and open it.

Run `./release.sh` before pushing. It stamps a new version so players get the update right away.

## Credits

- Roster, stats, schedule and contract data: [nflverse](https://github.com/nflverse) and [Over The Cap](https://overthecap.com), as of December 23, 2026. Reshaped for the game.
- Typeface: Barlow by Jeremy Tribby, SIL Open Font License 1.1.
- Player and coach ratings are original opinions made for this game.

Hot Seat is an unofficial fan project. It is not affiliated with or endorsed by the NFL, its teams, its players or its coaches. Events in the game are fictional.
