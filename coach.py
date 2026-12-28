# coach.py - makes today's workout.
#
# Gemini chooses exercises from our fixed list in moves.py and writes a short intro.
# Our own code decides the timing, the body focus and what is safe.
# If Gemini is slow, down or over its limit, our backup plan is used instead.
import os
import random
import time

from google import genai
from google.genai import types
from pydantic import BaseModel

from moves import MOVES

# If the first model fails, we try the second one
MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"]

# The only answers we accept. These are the same words as in the setup form.
ALLOWED = {
    "minutes": [5, 10, 20],
    "level": ["Just starting", "Getting back into it", "Already active"],
    "focus": ["Full body", "Upper body", "Legs", "Core"],
    "pain": ["Nothing", "Knees", "Back", "Shoulders"],
    "stop": ["I get bored", "No time", "I feel lazy", "I have no one to do it with"],
}

# minutes: (how many moves, how many rounds, work seconds, rest seconds)
TIMES = {5: (5, 1, 45, 15), 10: (5, 2, 45, 15), 20: (8, 2, 55, 20)}
# People who get bored do more different moves and fewer repeats
BORED_TIMES = {5: (5, 1, 45, 15), 10: (10, 1, 45, 15), 20: (10, 2, 45, 15)}

# Beginners work 5 seconds less and rest 5 seconds more. Active people do the opposite.
LEVEL_CHANGE = {"Just starting": -5, "Getting back into it": 0, "Already active": 5}

# If you trained one area yesterday, today moves on to the next one
NEXT_FOCUS = {"Upper body": "Legs", "Legs": "Core", "Core": "Upper body"}


# The shape Gemini's answer must have
class Answer(BaseModel):
    title: str
    why: str
    exercise_ids: list[str]


def clean_profile(data):
    """Return the profile, or raise ValueError if an answer is not one of our choices.

    This also means nobody can send their own instructions to Gemini through these fields."""
    profile = {}
    for question, choices in ALLOWED.items():
        if data.get(question) not in choices:
            raise ValueError(f"Unknown answer for {question}")
        profile[question] = data[question]
    return profile


def get_times(profile):
    """Our code does the timing, because AI often gets sums wrong."""
    table = BORED_TIMES if profile["stop"] == "I get bored" else TIMES
    count, rounds, work, rest = table[profile["minutes"]]
    change = LEVEL_CHANGE[profile["level"]]
    return count, rounds, work + change, rest - change


def safe_ids(pain):
    """Every exercise this person may do."""
    return [id for id, move in MOVES.items() if pain not in move["avoid"]]


def pick_focus(wanted, yesterday, pain):
    """Choose today's focus. Returns the focus and the reason, if it is not the one they asked for."""
    if wanted == "Full body":
        return wanted, ""
    focus, reason = wanted, ""
    # Do not train the same area hard two days in a row
    if wanted == yesterday:
        focus, reason = NEXT_FOCUS[wanted], "rest"
    # If this area hurts, we may have no safe moves for it
    if not any(MOVES[id]["part"] == focus for id in safe_ids(pain)):
        focus, reason = "Full body", "pain"
    return focus, reason


def build_list(suggested, focus, pain, count, recent):
    """Turn suggestions into a list that follows all our rules.

    1. Only exercises from our list that are safe for this person, with no repeats.
    2. A gentle warm-up comes first.
    3. At least half of the moves train today's focus, if we have enough of them.
    4. Any gaps are filled from our own list, using ones they have not done lately."""
    allowed = safe_ids(pain)
    chosen = [id for id in dict.fromkeys(suggested) if id in allowed]

    # Our own order for filling gaps: random, but recent ones go last
    spare = [id for id in allowed if id not in chosen]
    random.shuffle(spare)
    spare.sort(key=lambda id: id in recent)

    # 2. Warm-up first
    warm = next((id for id in chosen + spare if MOVES[id]["warm"]), None)
    others = [id for id in chosen if id != warm]
    spare = [id for id in spare if id != warm]

    # 3. Enough moves for today's focus. The warm-up does not count.
    is_focus = lambda id: focus != "Full body" and MOVES[id]["part"] == focus
    needed = count // 2 if focus != "Full body" else 0
    on_focus = ([id for id in others if is_focus(id)] + [id for id in spare if is_focus(id)])[:max(needed, sum(map(is_focus, others)))]

    # 4. Fill up to the right number, then keep the order we were given
    rest = [id for id in others + spare if id not in on_focus]
    picked = ([warm] + on_focus + rest)[:count]
    return sorted(picked, key=lambda id: (id != warm, suggested.index(id) if id in suggested else 99))


def ask_gemini(profile, focus, count, recent):
    """Ask Gemini to choose. Raises an error if no model answers."""
    menu = "\n".join(f"- {id}: {MOVES[id]['name']} ({MOVES[id]['part']})" for id in safe_ids(profile["pain"]))
    prompt = f"""You are a friendly, careful trainer for people who are new to exercise.
Choose exactly {count} different exercises from this list for one home workout. Use only these ids:
{menu}

The person:
- Level: {profile["level"]}
- Today's focus: {focus}
- Something hurts: {profile["pain"]}
- What usually makes them stop: {profile["stop"]}

Rules:
- Start with march or side-steps as a warm-up.
- Unless the focus is Full body, at least half of the exercises must train the focus.
- Do not put two very similar exercises next to each other.
- They did these last time, so choose others where you can: {", ".join(recent) or "none"}
- title: 2 to 5 plain words. why: one friendly sentence, under 18 words, on why this suits them today.
- Do not promise results and do not give medical advice.
"""
    client = genai.Client(
        http_options=types.HttpOptions(timeout=12000, retry_options=types.HttpRetryOptions(attempts=1))
    )
    start = time.time()
    last_error = None
    for model in MODELS:
        # Do not keep someone waiting: after 6 seconds, stop trying and use the backup plan
        if time.time() - start > 6:
            break
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=Answer,
                ),
            )
            return Answer.model_validate_json(response.text)
        except Exception as error:
            print(model, "failed:", error)
            last_error = error
    raise last_error


def make_plan(profile, recent, yesterday=None):
    """The main function. Always returns a full workout, with or without Gemini."""
    count, rounds, work, rest = get_times(profile)
    focus, reason = pick_focus(profile["focus"], yesterday, profile["pain"])

    try:
        if not os.getenv("GEMINI_API_KEY"):
            raise RuntimeError("GEMINI_API_KEY is missing")
        answer = ask_gemini(profile, focus, count, recent)
        source, title, why = "gemini", answer.title[:40], answer.why[:160]
        suggested = answer.exercise_ids[:count]
    except Exception as error:
        print("Using the backup plan:", error)
        source, title = "backup", "Your easy win" if profile["level"] == "Just starting" else "Today's session"
        why = "Picked from our list to match your answers."
        suggested = []

    ids = build_list(suggested, focus, profile["pain"], count, recent)
    return {
        "title": title, "why": why, "source": source,
        # How many of Gemini's choices we had to replace
        "swapped": len([id for id in ids if id not in suggested]) if source == "gemini" else 0,
        "focus": focus, "focusReason": reason,
        "minutes": profile["minutes"], "rounds": rounds, "work": work, "rest": rest,
        "moves": [{"id": id, "name": MOVES[id]["name"], "part": MOVES[id]["part"],
                   "steps": MOVES[id]["steps"], "easier": MOVES[id]["easier"]} for id in ids],
    }
