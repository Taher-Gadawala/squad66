# Squad66

A phone-first web app for people who find it hard to start working out, or to keep going.
You get a short home workout with a moving picture for every exercise. Finish it and arcade tickets print out. Swap them for prizes, and bring friends so nobody does it alone.

**Live app:** https://squad66.vercel.app (no login, no install)

## What it does

- **Setup:** five taps, no typing. One question is "What usually makes you stop?", and the answer changes the app:
  - *I get bored:* more different moves and fewer repeats
  - *No time:* the 5-minute version comes first
  - *I feel lazy:* one easy move, then "Keep going?"
  - *I have no one to do it with:* the invite comes right after the first workout
- **Guided workout:** one exercise at a time with an animation, three steps, an easier version, a timer, Back, Pause and Next. You choose your own rest time. Leave at any point and continue later that day.
- **Tickets:** 10 for each day you train, plus 5 when the day counts for your squad.
- **Prizes, for your card:** new stamps, ticket colours, a secret look and a weekly streak saver unlock straight away.
- **Prizes, from your friends:** chai, samosa, ice cream, burger or a movie ticket. A friend buys it, then taps Given. The mega prize, a squad road trip, unlocks after 66 squad days.
- **Looks:** the app starts with the Round 2 theme: dark with a lime accent, in Manrope. Water, Gola (bright, made for sunlight) and Arcade are free extras. The last one is a secret until you win it. Each look has its own picture that fills up as you work out and as your squad trains: a bottle, a tub, a gola, a capsule machine and one more.
- **After day 66:** a finish screen with your numbers, then Round 2 with a new card. Your old card, tickets and squad stay.
- **Coming back:** after a missed day, your stamps are still there and the app offers a 5-minute start. No guilt.
- **Squad:** share a join link. Everyone trains at any time of the day, and the day counts when at least half the squad shows up.
- **Progress:** 66 ticket stubs that get stamped, and your minutes for the last 7 days.
- **Demo squad:** made-up friends, so anyone can try the squad features alone.

## See day 66 without waiting

Open https://squad66.vercel.app/?test and tap **Test mode**. You can jump to the last day, go to tomorrow, pretend the squad missed a day, or get tickets for every prize. Test mode saves separately, so it never changes a real card or a real squad.

## How AI is used

Gemini chooses exercises from our fixed list of 16 and writes the short intro. Our own code does the rest:

- It works out the timing, so the minutes always add up.
- It removes anything that is not in our list or does not suit what hurts.
- It aims for at least half of the moves on today's focus (fewer if too few are safe for you), and never the same area two days in a row.
- If Gemini is not available, a backup plan comes from the same list.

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
Without any keys, the backup workouts, prizes and demo squad still work.

For real squads, create a Supabase project and run `schema.sql` once in its SQL Editor.

Check the rules with `python -m unittest`.

## Files

| File | Job |
|---|---|
| `app.py` | Web addresses (routes) |
| `coach.py` | Asks Gemini, checks the answer, uses the backup plan |
| `moves.py` | The 16 exercises |
| `squad.py` | Squad rules, tickets, prizes and the database |
| `schema.sql` | Database tables |
| `test_rules.py` | Tests for our rules |
| `templates/index.html` | The page, icons and stamps |
| `public/style.css` | Colours, tickets and animations |
| `public/js/app.js` | Starts the app, setup and the Today screen |
| `public/js/player.js` | The guided workout |
| `public/js/figures.js` | The exercise animations |
| `public/js/fill.js` | The picture that fills up, one piece of code for every look |
| `public/js/party.js`, `finish.js` | The ticket printer after a workout, and the day 66 screen |
| `public/js/testmode.js` | The tools for `?test` |
| `public/js/squad.js`, `prizes.js`, `progress.js` | The other three screens |
| `public/js/store.js`, `ui.js` | Saved data, and shared helpers |

## Credits

- Fonts: Manrope, Gabarito and Bowlby One, all free under the SIL Open Font License (see `public/fonts/OFL.txt`).
- Libraries: Flask, google-genai, supabase and python-dotenv.
- The exercise figures, icons, stamps and fill pictures were drawn in code for this project. No templates were used.

## Known limits

- It trusts you: someone could skip through a workout and still earn tickets.
- There are no accounts, so clearing your browser data removes you from your squad on that phone.
- The safety check follows simple rules. It is not medical advice.
