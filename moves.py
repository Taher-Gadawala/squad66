# moves.py - our own list of exercises.
# It is used in two places: the backup plan when Gemini fails,
# and replacing any Gemini move that does not pass our checks in coach.py.
#
# gear:  "none" (anywhere), "dumbbells" or "gym"
# avoid: who should NOT get this move, using the same words as the setup question

MOVES = [
    # Gentle moves that also work as a warm-up
    {"name": "March on the spot", "how": "Lift your knees one at a time and swing your arms.", "easier": "Keep your feet closer to the floor.", "gear": "none", "avoid": []},
    {"name": "Side steps", "how": "Step to one side, bring your feet together, then go back.", "easier": "Take smaller steps.", "gear": "none", "avoid": []},
    {"name": "Forward toe taps", "how": "Tap one foot in front of you, bring it back, then switch.", "easier": "Hold a wall and go slowly.", "gear": "none", "avoid": []},
    {"name": "Arm circles", "how": "Hold your arms out and draw small circles. Change direction halfway.", "easier": "Bend your elbows.", "gear": "none", "avoid": ["Shoulders"]},
    {"name": "Hip circles", "how": "Hands on your hips. Draw slow circles with your hips.", "easier": "Make the circles smaller.", "gear": "none", "avoid": ["Back"]},

    # No equipment
    {"name": "Chair squats", "how": "Sit back until you touch a chair, then stand up tall.", "easier": "Push up with your hands to help you stand.", "gear": "none", "avoid": ["Knees"]},
    {"name": "Wall push-ups", "how": "Hands on a wall, bend your elbows, then push away.", "easier": "Stand closer to the wall.", "gear": "none", "avoid": ["Shoulders"]},
    {"name": "Glute bridges", "how": "Lie on your back with bent knees. Lift your hips, pause, then lower.", "easier": "Lift only halfway.", "gear": "none", "avoid": ["Back"]},
    {"name": "Heel raises", "how": "Hold a wall. Rise onto your toes, then lower slowly.", "easier": "Rise only a little.", "gear": "none", "avoid": []},
    {"name": "Lying heel taps", "how": "Lie on your back with your knees up. Tap one heel down, then the other.", "easier": "Keep the other foot on the floor.", "gear": "none", "avoid": []},
    {"name": "Bird dog", "how": "On hands and knees, reach one arm forward and the other leg back. Switch.", "easier": "Move only your leg.", "gear": "none", "avoid": ["Knees", "Shoulders"]},
    {"name": "Side leg raises", "how": "Hold a wall. Lift one leg out to the side. Switch legs halfway.", "easier": "Lift lower and slower.", "gear": "none", "avoid": []},
    {"name": "Wall plank", "how": "Lean on a wall with your forearms. Keep your body in one straight line.", "easier": "Stand closer to the wall.", "gear": "none", "avoid": ["Shoulders"]},
    {"name": "Standing crunches", "how": "Bring one knee up towards the opposite elbow. Switch sides.", "easier": "Lift only the knee.", "gear": "none", "avoid": ["Back"]},
    {"name": "Reverse lunges", "how": "Step one foot back, bend both knees, then return. Switch legs.", "easier": "Hold a chair and bend less.", "gear": "none", "avoid": ["Knees"]},
    {"name": "Straight leg raises", "how": "Lie on your back with one knee bent. Lift the straight leg, then lower it.", "easier": "Lift it only a little.", "gear": "none", "avoid": ["Back"]},
    {"name": "Clamshells", "how": "Lie on your side with bent knees. Open the top knee, then close it.", "easier": "Open it halfway.", "gear": "none", "avoid": []},
    {"name": "Seated punches", "how": "Sit tall on a chair and punch forward, one arm at a time.", "easier": "Punch slower.", "gear": "none", "avoid": ["Shoulders"]},
    {"name": "Slow step-ups", "how": "Step up onto a low stair, then step down. Switch legs halfway.", "easier": "Hold the railing.", "gear": "none", "avoid": ["Knees"]},
    {"name": "Shoulder blade squeezes", "how": "Stand tall and pull your shoulder blades together for two seconds.", "easier": "Do it sitting down.", "gear": "none", "avoid": ["Shoulders"]},
    {"name": "Seated knee lifts", "how": "Sit tall on a chair and lift one knee, then the other.", "easier": "Hold the sides of the chair.", "gear": "none", "avoid": []},

    # Dumbbells
    {"name": "Dumbbell curls", "how": "Keep your elbows by your sides and lift the weights to your chest.", "easier": "Lift one arm at a time.", "gear": "dumbbells", "avoid": []},
    {"name": "Dumbbell chair squats", "how": "Hold the weights by your sides. Sit back to a chair, then stand.", "easier": "Use one weight.", "gear": "dumbbells", "avoid": ["Knees", "Back"]},
    {"name": "Dumbbell floor press", "how": "Lie on your back and push the weights up from your chest.", "easier": "Use lighter weights.", "gear": "dumbbells", "avoid": ["Shoulders"]},
    {"name": "One-arm rows", "how": "Rest one hand on a chair. Pull the weight up to your hip. Switch halfway.", "easier": "Use a lighter weight.", "gear": "dumbbells", "avoid": ["Back", "Shoulders"]},

    # Gym
    {"name": "Easy treadmill walk", "how": "Walk at a pace where you can still talk.", "easier": "Slow down and hold the rails.", "gear": "gym", "avoid": []},
    {"name": "Light leg press", "how": "Push the plate away slowly, then come back with control.", "easier": "Take off some weight.", "gear": "gym", "avoid": ["Knees", "Back"]},
    {"name": "Seated cable row", "how": "Sit tall and pull the handle to your stomach.", "easier": "Pick a lighter weight.", "gear": "gym", "avoid": ["Back", "Shoulders"]},
    {"name": "Chest press machine", "how": "Push the handles away, then bring them back slowly.", "easier": "Pick a lighter weight.", "gear": "gym", "avoid": ["Shoulders"]},
    {"name": "Lat pulldown", "how": "Pull the bar down to your upper chest, then let it rise slowly.", "easier": "Pick a lighter weight.", "gear": "gym", "avoid": ["Shoulders"]},
]
