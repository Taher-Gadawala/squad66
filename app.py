# app.py - the server. It has two jobs right now:
# 1. send the page to the browser   2. answer a small "are you alive?" check
from flask import Flask, jsonify, render_template

# static_folder="public" means: style.css and app.js live in the public folder.
# Vercel also looks for a folder with exactly this name, so do not rename it.
app = Flask(__name__, static_folder="public", static_url_path="")


@app.route("/")
def home():
    # Flask looks inside the templates folder for this file
    return render_template("index.html")


@app.route("/api/health")
def health():
    # The Gemini and squad routes will be added below this one later
    return jsonify({"ok": True})


if __name__ == "__main__":
    # This only runs on your laptop, not on Vercel
    app.run(debug=True, port=5000)
