# app.py - the web server. Each function below answers one address (a "route").
# The real work happens in coach.py (workouts) and squad.py (friends).
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

import coach
import squad

load_dotenv()  # on your laptop, this reads the keys from .env

# Vercel looks for a folder called "public" and a variable called "app", so keep both names.
app = Flask(__name__, static_folder="public", static_url_path="")


def sent():
    """The JSON the phone sent us, or an empty dictionary."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def secret():
    """Your squad secret travels in a header, so it never shows up in a link."""
    return request.headers.get("X-Member-Secret", "")


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/health")
def health():
    return jsonify({"ok": True})


# ---------- Workout ----------

@app.route("/api/plan", methods=["POST"])
def plan():
    data = sent()
    try:
        profile = coach.clean_profile(data)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    recent = data.get("recent") if isinstance(data.get("recent"), list) else []
    # Only pass on names that look like exercise names
    recent = [r for r in recent if isinstance(r, str) and len(r) <= 40 and r.replace("-", "").replace(" ", "").isalpha()]
    return jsonify(coach.make_plan(profile, recent[:10]))


# ---------- Squad ----------

@app.route("/api/demo")
def demo():
    day = squad.clean_day(request.args.get("day"))
    tickets = squad.clean_number(request.args.get("tickets"), 0, 660)
    return jsonify(squad.demo_view("You", request.args.get("done") == "1", tickets, day))


@app.route("/api/squads", methods=["POST"])
def create_squad():
    return jsonify(squad.create(sent()))


@app.route("/api/squads/<code>/invite")
def invite(code):
    return jsonify(squad.invite(code))


@app.route("/api/squads/<code>/join", methods=["POST"])
def join_squad(code):
    return jsonify(squad.join(code, sent()))


@app.route("/api/squads/<code>")
def view_squad(code):
    return jsonify(squad.view(code, secret(), request.args.get("day")))


@app.route("/api/squads/<code>/checkin", methods=["POST"])
def checkin(code):
    return jsonify(squad.checkin(code, secret(), sent()))


@app.route("/api/squads/<code>/cheer", methods=["POST"])
def cheer(code):
    return jsonify(squad.cheer(code, secret(), sent()))


@app.route("/api/squads/<code>/claim", methods=["POST"])
def claim(code):
    return jsonify(squad.claim(code, secret(), sent()))


@app.route("/api/squads/<code>/given", methods=["POST"])
def given(code):
    return jsonify(squad.given(code, secret(), sent()))


@app.route("/api/squads/<code>/prizes", methods=["POST"])
def prizes(code):
    return jsonify(squad.set_prizes(code, secret(), sent()))


@app.route("/api/squads/<code>/leave", methods=["POST"])
def leave(code):
    return jsonify(squad.leave(code, secret()))


# ---------- When something goes wrong ----------

@app.errorhandler(squad.SquadError)
def explain(error):
    """Problems we expected, with a message the user can act on."""
    return jsonify({"error": error.message}), error.status


@app.errorhandler(500)
def surprise(error):
    """Problems we did not expect, for example Supabase being down."""
    return jsonify({"error": "Couldn't reach the squad right now. Try again in a minute."}), 500


if __name__ == "__main__":
    # This only runs on your laptop, not on Vercel
    app.run(debug=True, port=5000)
