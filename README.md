# Squad66

A phone-first web app for people who find it hard to start working out, or to keep going.
You get a short workout for today, your friends train whenever it suits them, and the day counts when at least half the squad shows up.

**Live app:** https://squad66.vercel.app (no login, no install)

## What it does

- **Today:** four quick questions, then a 5, 10 or 20 minute workout with a full screen timer. You can also log a walk, a run or a game.
- **Squad:** start a squad and share a join link. A tank fills up as people train, and friends can cheer each other in the feed.
- **Prizes:** each day you train earns 10 tickets, plus 5 when the day counts for your squad. Swap them for a prize, and a friend gives it to you in real life and taps "Given".
- **Progress:** one drop for each of 66 days, and your minutes for the last 7 days.
- **Demo squad:** made-up friends, so anyone can try the squad features alone.

## How AI is used

Gemini chooses the exercises and writes the short instructions. Our own code does the rest:

- It works out the timing, so the minutes always add up.
- It checks each move against the person's pain, level and equipment, and swaps any that fail.
- If Gemini is not available, a backup plan comes from our own list in `moves.py`.

The app always says where the workout came from. The code was built with help from AI tools.

## Run it on your computer

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python app.py
```

Put your keys in `.env`, then open http://127.0.0.1:5000. On a Mac, use `source .venv/bin/activate` and `cp` instead.
Without any keys, the backup workouts and the demo squad still work.

For real squads, create a Supabase project and run `schema.sql` once in its SQL Editor.

Check the rules with `python -m unittest`.

## Files

| File | Job |
|---|---|
| `app.py` | Web addresses (routes) |
| `coach.py` | Asks Gemini, checks the answer, uses the backup plan |
| `moves.py` | Our own list of exercises |
| `squad.py` | Squad rules, tickets and the database |
| `schema.sql` | Database tables |
| `test_rules.py` | Tests for our rules |
| `templates/index.html` | The page |
| `public/style.css` | Colours, glass, liquid and animations |
| `public/js/` | `app.js` (Today, Progress), `player.js` (timer), `squad.js` (Squad, Prizes), `store.js` (saved data), `ui.js` (shared helpers) |

## Known limits

- It trusts you: someone could skip through a workout and still earn tickets.
- There are no accounts, so clearing your browser data removes you from your squad on that phone.
- The safety check looks for risky words. It is not medical advice.
