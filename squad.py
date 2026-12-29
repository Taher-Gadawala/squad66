# squad.py - everything about squads: joining, the feed, cheers, tickets and prizes.
#
# The top half is plain rules with no database, so it is easy to test and explain.
# The bottom half reads and writes the Supabase tables from schema.sql.
import os
import secrets
import uuid
from datetime import date, datetime, timedelta, timezone

from postgrest.exceptions import APIError
from supabase import create_client

TICKETS_PER_WORKOUT = 10
SQUAD_BONUS = 5          # extra, for everyone who trained on a day that counted
MAX_MEMBERS = 8
GOAL_DAYS = 66

# The same prizes and prices for everyone. Nobody can change them from the app.
# kind "app":    unlocks something in the app straight away
# kind "saver":  counts yesterday, so the squad keeps its streak. Once a week per squad
# kind "friend": a friend buys it in real life, then taps "Given"
# kind "mega":   not for sale. It unlocks when the squad has finished 66 days
#
# Prices: a day earns 10 tickets, or 15 when the day counts for your squad. So 66 days earn
# 990 at most. One of everything costs 1,255, so nobody can buy it all in one round.
PRIZES = [
    {"id": "stamp-star", "kind": "app", "name": "Star stamp", "cost": 15, "about": "A new stamp for your 66 days."},
    {"id": "paper-mint", "kind": "app", "name": "Mint tickets", "cost": 30, "about": "All your tickets turn mint green."},
    {"id": "saver", "kind": "saver", "name": "Streak saver", "cost": 45, "about": "Squad missed yesterday? This keeps your streak. Once a week."},
    {"id": "stamp-bolt", "kind": "app", "name": "Lightning stamp", "cost": 60, "about": "The loudest stamp for your 66 days."},
    {"id": "look-secret", "kind": "app", "name": "Secret look", "cost": 100, "about": "Nobody sees it until they unlock it."},
    {"id": "chai", "kind": "friend", "name": "Chai from a friend", "cost": 75, "about": "The classic."},
    {"id": "samosa", "kind": "friend", "name": "Samosa or vada pav", "cost": 120, "about": "Hot, from your usual place."},
    {"id": "icecream", "kind": "friend", "name": "Ice cream", "cost": 160, "about": "One scoop. Two if they're nice."},
    {"id": "burger", "kind": "friend", "name": "Burger or pizza", "cost": 250, "about": "Your choice of the two."},
    {"id": "movie", "kind": "friend", "name": "Movie ticket", "cost": 400, "about": "You pick the film."},
    {"id": "mega", "kind": "mega", "name": "MEGA: squad road trip", "cost": 0, "about": "Not for sale. Unlocks when your squad finishes 66 days."},
]
SAVER_DAYS = 7        # days between two streak savers
APP_NAME = "Squad66"  # saved as the giver when the app itself gives the prize

# No 0, O, 1, I or L, because they are easy to mix up when typing
CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


class SquadError(Exception):
    """A problem we can explain to the user. status is the HTTP status code."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


# ---------- Rules (no database here) ----------

def people_needed(member_count):
    """At least half the squad, rounded up. 2 people -> 1, 3 -> 2, 4 -> 2, 5 -> 3."""
    return (member_count + 1) // 2


def day_counts(day, members, trained_on):
    """Did at least half of the people who were in the squad that day train?"""
    in_squad = [m for m in members if m["joined_day"] <= day]
    return bool(in_squad) and len(trained_on.get(day, set())) >= people_needed(len(in_squad))


def squad_streak(today, members, trained_on, saved=()):
    """Count backwards from today until we find a day that did not count.

    saved holds the days that someone rescued with a streak saver."""
    def ok(day):
        return day.isoformat() in saved or day_counts(day.isoformat(), members, trained_on)

    streak = 0
    day = today
    # Today is not over yet, so an unfinished today does not break the streak
    if not ok(day):
        day -= timedelta(days=1)
    while ok(day):
        streak += 1
        day -= timedelta(days=1)
    return streak


def next_saver(today, saved):
    """The date the squad may use its next streak saver, or None if it is ready now."""
    if not saved:
        return None
    # A saver is used the day after the day it rescues
    used = date.fromisoformat(max(saved)) + timedelta(days=1)
    ready = used + timedelta(days=SAVER_DAYS)
    return ready.isoformat() if ready > today else None


def can_save(today, members, trained_on, saved):
    """A streak saver only helps if yesterday was missed and there was a streak before it."""
    if next_saver(today, saved):
        return False
    yesterday, before = today - timedelta(days=1), today - timedelta(days=2)
    missed = yesterday.isoformat() not in saved and not day_counts(yesterday.isoformat(), members, trained_on)
    return missed and squad_streak(before, members, trained_on, saved) > 0


def build_view(squad, members, activities, cheers, me_id, today):
    """Turn rows from the database into exactly what the app shows."""
    # trained_on = {"2026-12-28": {1, 4}} means members 1 and 4 trained that day
    trained_on = {}
    for a in activities:
        if a["kind"] == "workout":
            trained_on.setdefault(a["day"], set()).add(a["member_id"])
    saved = {a["day"] for a in activities if a["kind"] == "prize" and a["title"] == "Streak saver"}
    good_days = {day for day in trained_on if day_counts(day, members, trained_on)}

    people = []
    for m in members:
        days = {day for day, ids in trained_on.items() if m["id"] in ids}
        spent = sum(a["cost"] for a in activities if a["member_id"] == m["id"] and a["kind"] == "prize")
        earned = m["start_tickets"] + TICKETS_PER_WORKOUT * len(days) + SQUAD_BONUS * len(days & good_days)
        people.append({
            "id": m["id"], "name": m["name"], "you": m["id"] == me_id, "days": len(days),
            "doneToday": today.isoformat() in days, "tickets": earned - spent,
        })

    names = {m["id"]: m["name"] for m in members}
    feed = []
    for a in sorted(activities, key=lambda a: a["created_at"], reverse=True)[:20]:
        fans = [c["member_id"] for c in cheers if c["activity_id"] == a["id"]]
        feed.append({
            "id": a["id"], "name": names[a["member_id"]], "you": a["member_id"] == me_id,
            "kind": a["kind"], "title": a["title"], "minutes": a["minutes"], "day": a["day"],
            "cheers": len(fans), "cheered": me_id in fans, "givenBy": a.get("given_by"),
        })

    # Every claimed prize, newest first. givenBy is empty while the squad still owes it.
    claims = [
        {"id": a["id"], "name": names[a["member_id"]], "you": a["member_id"] == me_id,
         "title": a["title"], "cost": a["cost"], "day": a["day"], "givenBy": a.get("given_by")}
        for a in sorted(activities, key=lambda a: a["created_at"], reverse=True) if a["kind"] == "prize"
    ]

    return {
        "code": squad["code"], "name": squad["name"], "prizes": PRIZES,
        "members": people, "feed": feed, "claims": claims,
        "streak": squad_streak(today, members, trained_on, saved),
        "canSave": can_save(today, members, trained_on, saved),
        "nextSaver": next_saver(today, saved),
        # Every day that counted, in a row or not. 66 of them win the road trip
        "squadDays": len(good_days | saved),
        "trainedToday": len(trained_on.get(today.isoformat(), set())),
        "needed": people_needed(len(members)),
    }


def demo_view(name, done, start_tickets, today, past_days=4, missed=False):
    """A made-up squad, so anyone can look around without friends or a database.

    past_days and missed are only used by test mode, to jump ahead in time."""
    def back(n):
        return (today - timedelta(days=n)).isoformat()

    members = [
        {"id": 1, "name": name, "start_tickets": start_tickets, "joined_day": back(0)},
        {"id": 2, "name": "Aisha", "start_tickets": 0, "joined_day": back(max(9, past_days))},
        {"id": 3, "name": "Rohan", "start_tickets": 80, "joined_day": back(max(9, past_days))},
        {"id": 4, "name": "Meera", "start_tickets": 0, "joined_day": back(max(9, past_days))},
    ]
    log = [(2, 0, "Morning yoga", 20), (3, 1, "Evening run", 25), (4, 1, "Home workout", 10),
           (2, 2, "Home workout", 10), (4, 2, "Walk", 30), (2, 3, "Home workout", 10),
           (3, 3, "Football", 45), (2, 4, "Morning yoga", 20), (4, 4, "Home workout", 10)]
    # Older days, so test mode can show a squad that is almost finished
    log += [(who, ago, "Home workout", 10) for ago in range(5, past_days + 1) for who in (2, 3)]
    if missed:
        log = [row for row in log if row[1] != 1]
    activities = [
        {"id": i, "member_id": who, "kind": "workout", "title": title, "minutes": minutes, "cost": 0,
         "day": back(ago), "created_at": back(ago) + f"T{max(0, 20 - i):02}"}
        for i, (who, ago, title, minutes) in enumerate(log)
    ]
    # Rohan is waiting for a prize, so visitors can try the "Given" button
    activities.append({"id": 9050, "member_id": 3, "kind": "prize", "title": "Chai from a friend",
                       "minutes": 0, "cost": 75, "day": back(1), "created_at": back(1) + "T22"})
    if done:
        activities.append({"id": 9100, "member_id": 1, "kind": "workout", "title": "Home workout",
                           "minutes": 10, "cost": 0, "day": back(0), "created_at": back(0) + "T23"})
    cheers = [{"activity_id": 0, "member_id": 3}, {"activity_id": 0, "member_id": 4}, {"activity_id": 1, "member_id": 2}]
    view = build_view({"code": "DEMO", "name": "Demo squad", "prizes": PRIZES},
                      members, activities, cheers, 1, today)
    view["demo"] = True
    return view


# ---------- Checking what people send us ----------

def clean_text(value, limit, label):
    """Remove extra spaces and check the length."""
    text = " ".join(str(value or "").split())
    if not text:
        raise SquadError(f"Add {label}.")
    return text[:limit]


def clean_number(value, low, high):
    """Turn value into a whole number between low and high."""
    try:
        return max(low, min(high, int(value)))
    except (TypeError, ValueError):
        return low


def read_day(value):
    """Turn text like "2026-12-28" into a date."""
    try:
        day = date.fromisoformat(str(value))
    except ValueError:
        day = None
    if not day or not 2020 <= day.year <= 2100:
        raise SquadError("That date doesn't look right.")
    return day


def clean_day(value):
    """The phone sends its own date, because midnight is different around the world."""
    day = read_day(value)
    # No place on Earth is more than one day away from the UTC date
    if abs((day - datetime.now(timezone.utc).date()).days) > 1:
        raise SquadError("Check the date on your phone.")
    return day


# ---------- Database ----------

def db():
    """Connect to Supabase with the secret key. The key stays on the server."""
    url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_SECRET_KEY")
    if not url or not key:
        raise SquadError("Real squads aren't switched on yet. You can look around the demo squad.", 503)
    return create_client(url, key)


def find_squad(d, code):
    rows = d.table("squads").select("*").eq("code", str(code).upper()).execute().data
    if not rows:
        raise SquadError("No squad has that code. Check it with your friend.", 404)
    return rows[0]


def find_me(d, code, secret):
    """The secret proves who you are, so nobody can post as you."""
    try:
        secret = str(uuid.UUID(str(secret)))
    except ValueError:
        raise SquadError("You're not in this squad on this phone.", 403)
    rows = d.table("members").select("*").eq("squad_code", str(code).upper()).eq("secret", secret).execute().data
    if not rows:
        raise SquadError("You're not in this squad on this phone.", 403)
    return rows[0]


def load_view(d, code, me_id, today):
    """Read the four tables and build the view."""
    squad = find_squad(d, code)
    code = squad["code"]
    members = d.table("members").select("id,name,start_tickets,joined_day").eq("squad_code", code).order("id").execute().data
    activities = d.table("activities").select("*").eq("squad_code", code).order("id", desc=True).execute().data
    newest = [a["id"] for a in activities[:20]]
    cheers = d.table("cheers").select("*").in_("activity_id", newest).execute().data if newest else []
    return build_view(squad, members, activities, cheers, me_id, today)


def add_member(d, code, name, tickets, day):
    row = {"squad_code": code, "name": name, "start_tickets": clean_number(tickets, 0, TICKETS_PER_WORKOUT * GOAL_DAYS),
           "joined_day": day.isoformat()}
    return d.table("members").insert(row).execute().data[0]


def create(data):
    day = clean_day(data.get("day"))
    squad_name = clean_text(data.get("squadName"), 24, "a squad name")
    my_name = clean_text(data.get("name"), 16, "your name")
    d = db()
    code = "".join(secrets.choice(CODE_LETTERS) for _ in range(6))
    # The table has a prizes column from the first version, so we still fill it in.
    # The app never reads it. It always uses PRIZES from this file.
    d.table("squads").insert({"code": code, "name": squad_name, "prizes": PRIZES}).execute()
    me = add_member(d, code, my_name, data.get("tickets"), day)
    return {"secret": me["secret"], "view": load_view(d, code, me["id"], day)}


def join(code, data):
    day = clean_day(data.get("day"))
    my_name = clean_text(data.get("name"), 16, "your name")
    d = db()
    squad = find_squad(d, code)
    members = d.table("members").select("name").eq("squad_code", squad["code"]).execute().data
    if len(members) >= MAX_MEMBERS:
        raise SquadError(f"This squad is full. The limit is {MAX_MEMBERS} people.")
    if my_name.lower() in [m["name"].lower() for m in members]:
        raise SquadError("Someone in this squad already uses that name. Try another one.")
    me = add_member(d, squad["code"], my_name, data.get("tickets"), day)
    return {"secret": me["secret"], "view": load_view(d, squad["code"], me["id"], day)}


def invite(code):
    """What a friend sees before joining: the name and size of the squad, nothing more."""
    d = db()
    squad = find_squad(d, code)
    members = d.table("members").select("id").eq("squad_code", squad["code"]).execute().data
    return {"code": squad["code"], "name": squad["name"], "size": len(members)}


def view(code, secret, day):
    d = db()
    return load_view(d, code, find_me(d, code, secret)["id"], clean_day(day))


def checkin(code, secret, data):
    """Save today's workout. Doing it twice in one day changes nothing."""
    day = clean_day(data.get("day"))
    d = db()
    me = find_me(d, code, secret)
    done = d.table("activities").select("id").eq("member_id", me["id"]).eq("day", day.isoformat()).eq("kind", "workout").execute().data
    if not done:
        row = {
            "squad_code": me["squad_code"], "member_id": me["id"], "kind": "workout",
            "title": clean_text(data.get("title"), 40, "a title"),
            "minutes": clean_number(data.get("minutes"), 1, 300), "day": day.isoformat(),
        }
        try:
            d.table("activities").insert(row).execute()
        except APIError as error:
            # 23505 means "already exists": a double tap got here first, so all is well
            if error.code != "23505":
                raise
    return load_view(d, code, me["id"], day)


def cheer(code, secret, data):
    """Cheer an activity, or take the cheer back."""
    day = clean_day(data.get("day"))
    d = db()
    me = find_me(d, code, secret)
    activity_id = clean_number(data.get("activityId"), 0, 10**12)
    found = d.table("activities").select("id").eq("id", activity_id).eq("squad_code", me["squad_code"]).execute().data
    if not found:
        raise SquadError("That activity is gone.", 404)
    row = {"activity_id": activity_id, "member_id": me["id"]}
    if d.table("cheers").select("*").match(row).execute().data:
        d.table("cheers").delete().match(row).execute()
    else:
        d.table("cheers").insert(row).execute()
    return load_view(d, code, me["id"], day)


def claim(code, secret, data):
    """Spend tickets on a prize. The phone only sends which prize. The server looks up the price."""
    day = clean_day(data.get("day"))
    d = db()
    me = find_me(d, code, secret)
    now = load_view(d, code, me["id"], day)
    prize = next((p for p in PRIZES if p["id"] == data.get("prize")), None)
    if not prize:
        raise SquadError("That prize isn't on the counter. Refresh and pick again.")
    if prize["kind"] == "mega":
        raise SquadError("That one isn't for sale. Finish 66 squad days to win it.")
    # Already yours? Then nothing is charged. This helps if the internet dropped right after you paid.
    if prize["kind"] == "app" and any(c["you"] and c["title"] == prize["name"] for c in now["claims"]):
        return now
    mine = next(m for m in now["members"] if m["you"])
    if mine["tickets"] < prize["cost"]:
        raise SquadError(f"You need {prize['cost'] - mine['tickets']} more tickets for that.")
    if prize["kind"] == "friend" and len(now["members"]) < 2:
        raise SquadError("Invite a friend first, so someone can give you the prize.")
    if prize["kind"] == "saver" and now["nextSaver"]:
        raise SquadError("Your squad already used a streak saver this week.")
    if prize["kind"] == "saver" and not now["canSave"]:
        raise SquadError("There's no missed day to save right now.")
    d.table("activities").insert({
        "squad_code": me["squad_code"], "member_id": me["id"], "kind": "prize",
        "title": prize["name"], "cost": prize["cost"],
        # A saver is filed under yesterday, because that is the day it rescues
        "day": (day - timedelta(days=1) if prize["kind"] == "saver" else day).isoformat(),
        # The app gives its own prizes at once. A friend's prize starts out empty, which means waiting.
        "given_by": None if prize["kind"] == "friend" else APP_NAME,
    }).execute()
    return load_view(d, code, me["id"], day)


def given(code, secret, data):
    """A friend says they gave the prize. You cannot do this for your own prize."""
    day = clean_day(data.get("day"))
    d = db()
    me = find_me(d, code, secret)
    activity_id = clean_number(data.get("activityId"), 0, 10**12)
    found = d.table("activities").select("*").eq("id", activity_id).eq("squad_code", me["squad_code"]).eq("kind", "prize").execute().data
    if not found:
        raise SquadError("That prize is gone.", 404)
    if found[0]["member_id"] == me["id"]:
        raise SquadError("A friend has to tap this, not you.", 403)
    # If two friends tap at once, the first name stays
    if not found[0].get("given_by"):
        d.table("activities").update({"given_by": me["name"]}).eq("id", activity_id).execute()
    return load_view(d, code, me["id"], day)


def leave(code, secret):
    """Remove this person, and their activities, from the squad."""
    d = db()
    me = find_me(d, code, secret)
    d.table("members").delete().eq("id", me["id"]).execute()
    return {"left": True}
