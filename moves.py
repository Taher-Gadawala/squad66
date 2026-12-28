# moves.py - the only exercises this app will ever show.
# Gemini can only choose from this list, and so can the backup plan.
#
# part:  the body area it trains
# avoid: who should NOT get it, using the same words as the setup question
# warm:  True if it is gentle enough to come first
# The moving drawing for each id is in public/js/figures.js

MOVES = {
    # Full body
    "march": {
        "name": "March on the spot", "part": "Full body", "avoid": [], "warm": True,
        "steps": ["Stand tall.", "Lift one knee, then the other.", "Swing your arms as you go."],
        "easier": "Keep your feet close to the floor.",
    },
    "side-steps": {
        "name": "Side steps", "part": "Full body", "avoid": [], "warm": True,
        "steps": ["Put your hands on your hips.", "Step out to one side.", "Bring your feet together, then go back."],
        "easier": "Take smaller steps.",
    },
    "step-jacks": {
        "name": "Step jacks", "part": "Full body", "avoid": ["Shoulders"], "warm": False,
        "steps": ["Stand with your arms down.", "Step your feet apart and lift your arms.", "Step back in and lower them."],
        "easier": "Lift your arms only to shoulder height.",
    },
    # Upper body
    "wall-push-ups": {
        "name": "Wall push-ups", "part": "Upper body", "avoid": ["Shoulders"], "warm": False,
        "steps": ["Put your hands on a wall.", "Bend your elbows and lean in.", "Push back until your arms are straight."],
        "easier": "Stand closer to the wall.",
    },
    "arm-circles": {
        "name": "Arm circles", "part": "Upper body", "avoid": ["Shoulders"], "warm": False,
        "steps": ["Hold your arms out to the sides.", "Draw small circles.", "Change direction halfway."],
        "easier": "Lower your arms a little.",
    },
    "punches": {
        "name": "Standing punches", "part": "Upper body", "avoid": ["Shoulders"], "warm": False,
        "steps": ["Stand with one foot in front.", "Hold your fists near your chin.", "Punch forward, one arm at a time."],
        "easier": "Punch slowly, or sit on a chair.",
    },
    "wall-plank": {
        "name": "Wall plank", "part": "Upper body", "avoid": ["Shoulders"], "warm": False,
        "steps": ["Rest your forearms on a wall.", "Step your feet back.", "Hold your body straight and keep breathing."],
        "easier": "Stand closer to the wall.",
    },
    # Legs
    "chair-squats": {
        "name": "Chair squats", "part": "Legs", "avoid": ["Knees"], "warm": False,
        "steps": ["Stand in front of a chair.", "Sit back until you touch it.", "Stand up tall again."],
        "easier": "Push on the chair with your hands to stand up.",
    },
    "heel-raises": {
        "name": "Heel raises", "part": "Legs", "avoid": [], "warm": False,
        "steps": ["Rest a hand on a wall.", "Rise up onto your toes.", "Lower your heels slowly."],
        "easier": "Rise only a little.",
    },
    "reverse-lunges": {
        "name": "Reverse lunges", "part": "Legs", "avoid": ["Knees"], "warm": False,
        "steps": ["Stand tall.", "Step one foot back and bend both knees.", "Step in again, then switch legs."],
        "easier": "Hold a chair and bend less.",
    },
    "side-leg-raises": {
        "name": "Side leg raises", "part": "Legs", "avoid": [], "warm": False,
        "steps": ["Hold on to a chair.", "Lift one leg out to the side.", "Lower it slowly. Switch legs halfway."],
        "easier": "Lift your leg lower.",
    },
    "glute-bridges": {
        "name": "Glute bridges", "part": "Legs", "avoid": ["Back"], "warm": False,
        "steps": ["Lie on your back with your knees bent.", "Push your hips up.", "Pause, then lower slowly."],
        "easier": "Lift only halfway.",
    },
    # Core
    "heel-taps": {
        "name": "Lying heel taps", "part": "Core", "avoid": [], "warm": False,
        "steps": ["Lie down and lift your bent legs.", "Tap one heel on the floor.", "Bring it back up, then switch."],
        "easier": "Keep one foot on the floor the whole time.",
    },
    "bird-dog": {
        "name": "Bird dog", "part": "Core", "avoid": ["Knees", "Shoulders"], "warm": False,
        "steps": ["Get on your hands and knees.", "Reach one arm forward and the other leg back.", "Come back slowly, then switch."],
        "easier": "Move only your leg.",
    },
    "standing-crunches": {
        "name": "Standing crunches", "part": "Core", "avoid": ["Back"], "warm": False,
        "steps": ["Hold your hands near your head.", "Bring one knee up towards your elbow.", "Lower it, then switch sides."],
        "easier": "Lift your knee and keep your back still.",
    },
    "seated-knee-lifts": {
        "name": "Seated knee lifts", "part": "Core", "avoid": [], "warm": False,
        "steps": ["Sit tall on a chair.", "Lift one knee.", "Lower it slowly, then switch."],
        "easier": "Lift your foot only a little.",
    },
}
