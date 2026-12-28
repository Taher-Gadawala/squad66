# coach.py - makes today's workout.
#
# Gemini chooses the exercises. Our own code decides the timing and checks every move.
# If Gemini is slow, down or over its limit, our backup plan from moves.py is used instead.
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
    "equipment": ["At home, no equipment", "At home, with dumbbells", "At the gym"],
    "pain": ["Nothing", "Knees", "Back", "Shoulders"],
}

GEAR = {
    "At home, no equipment": ["none"],
    "At home, with dumbbells": ["none", "dumbbells"],
    "At the gym": ["none", "gym"],
}

# minutes: (how many moves, how many rounds, work seconds, rest seconds)
HOME_TIMES = {5: (5, 1, 45, 15), 10: (5, 2, 45, 15), 20: (10, 2, 45, 15)}
# Walking between machines takes time, so gym blocks are longer
GYM_TIMES = {5: (3, 1, 75, 25), 10: (5, 1, 90, 30), 20: (10, 1, 90, 30)}

# Beginners work 5 seconds less and rest 5 seconds more. Active people do the opposite.
LEVEL_CHANGE = {"Just starting": -5, "Getting back into it": 0, "Already active": 5}

# If one of these words is in a move's name, we do not give it to someone with that pain
RISKY_WORDS = {
    "Nothing": [],
    "Knees": ["squat", "lunge", "jump", "burpee", "step-up", "step up", "kneel", "bird dog", "leg press", "wall sit", "climber"],
    "Back": ["sit-up", "sit up", "crunch", "deadlift", "twist", "superman", "good morning", "row", "bridge", "swing"],
    "Shoulders": ["push-up", "push up", "chest press", "floor press", "shoulder press", "bench press", "arm press", "plank", "dip", "burpee", "arm circle", "overhead", "raise the arms", "climber", "pulldown", "punch"],
}
TOO_HARD_FOR_BEGINNERS = ["burpee", "jump", "pistol", "handstand", "sprint", "climber"]
EQUIPMENT_WORDS = ["dumbbell", "barbell", "kettlebell", "machine", "cable", "treadmill", "bench", "resistance band"]


# The shape Gemini's answer must have
class Move(BaseModel):
    name: str
    how: str
    easier: str


class Workout(BaseModel):
    title: str
    why: str
    moves: list[Move]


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
    table = GYM_TIMES if profile["equipment"] == "At the gym" else HOME_TIMES
    count, rounds, work, rest = table[profile["minutes"]]
    change = LEVEL_CHANGE[profile["level"]]
    return count, rounds, work + change, rest - change


def is_safe(move, profile):
    """Check one move against this person's pain, level and equipment."""
    name = move["name"].lower()
    text = name + " " + move["how"].lower()

    if any(word in name for word in RISKY_WORDS[profile["pain"]]):
        return False
    if profile["level"] == "Just starting" and any(word in text for word in TOO_HARD_FOR_BEGINNERS):
        return False
    if profile["equipment"] == "At home, no equipment" and any(word in text for word in EQUIPMENT_WORDS):
        return False
    # Very short or very long text would look broken on a phone
    return 3 <= len(move["name"]) <= 40 and 5 <= len(move["how"]) <= 160 and len(move["easier"]) <= 120


def our_moves(profile):
    """All moves from our list that suit this person, in a random order."""
    gear = GEAR[profile["equipment"]]
    good = [m for m in MOVES if m["gear"] in gear and profile["pain"] not in m["avoid"]]
    random.shuffle(good)
    # Gym or dumbbell moves go first, so people get what they asked for
    good.sort(key=lambda m: m["gear"] == "none")
    return [{"name": m["name"], "how": m["how"], "easier": m["easier"]} for m in good]


def ask_gemini(profile, count, recent):
    """Ask Gemini for the moves. Raises an error if no model answers."""
    prompt = f"""You are a friendly, careful trainer for people who are new to exercise.
Choose exactly {count} different exercises for one workout.

The person:
- Level: {profile["level"]}
- Place and equipment: {profile["equipment"]}
- Something hurts: {profile["pain"]}

Rules:
- The first exercise is a gentle warm-up.
- Every exercise can be done for about 45 seconds without counting.
- Leave out anything that could strain the area that hurts.
- With "At home, no equipment", use only the body, a wall, a chair or the floor.
- name: 2 to 4 words. how: one or two short sentences in simple English. easier: one short sentence with an easier version.
- title: 2 to 5 plain words. why: one friendly sentence, under 20 words, on why this suits them.
- Do not promise results and do not give medical advice.
- They did these recently, so choose other ones where you can: {", ".join(recent) or "none"}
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
                    response_schema=Workout,
                ),
            )
            return Workout.model_validate_json(response.text).model_dump()
        except Exception as error:
            print(model, "failed:", error)
            last_error = error
    raise last_error


def make_plan(profile, recent):
    """The main function. Always returns a full workout, with or without Gemini."""
    count, rounds, work, rest = get_times(profile)
    spare = our_moves(profile)

    try:
        if not os.getenv("GEMINI_API_KEY"):
            raise RuntimeError("GEMINI_API_KEY is missing")
        answer = ask_gemini(profile, count, recent)
        source = "gemini"
        title, why, suggested = answer["title"][:40], answer["why"][:160], answer["moves"]
    except Exception as error:
        print("Using the backup plan:", error)
        source = "backup"
        title = "Your easy win" if profile["level"] == "Just starting" else "Today's session"
        why = "Picked from our own list to match your answers."
        suggested = spare[:count]

    # Keep the moves that pass our checks and are not repeated
    moves, names = [], set()
    for move in suggested[:count]:
        name = move["name"].lower()
        if name not in names and is_safe(move, profile):
            moves.append(move)
            names.add(name)

    # Fill any gaps from our own list
    swapped = count - len(moves)
    for move in spare:
        if len(moves) == count:
            break
        if move["name"].lower() not in names:
            moves.append(move)
            names.add(move["name"].lower())

    return {
        "title": title, "why": why, "source": source, "swapped": swapped,
        "minutes": profile["minutes"], "rounds": rounds, "work": work, "rest": rest,
        "moves": moves,
    }
