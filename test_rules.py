# test_rules.py - checks our own rules. No internet or keys needed.
# Run it with:  python -m unittest
import unittest
from datetime import date
from itertools import product

import coach
import squad

TODAY = date(2026, 12, 28)


def member(id, joined="2026-12-20"):
    return {"id": id, "name": f"P{id}", "start_tickets": 0, "joined_day": joined}


class CoachTests(unittest.TestCase):
    def test_every_kind_of_person_gets_a_full_safe_backup_plan(self):
        for answers in product(*coach.ALLOWED.values()):
            profile = dict(zip(coach.ALLOWED, answers))
            count, rounds, work, rest = coach.get_times(profile)
            moves = coach.our_moves(profile)[:count]
            self.assertEqual(len(moves), count, profile)
            for move in moves:
                self.assertTrue(coach.is_safe(move, profile), (move["name"], profile))

    def test_plan_length_matches_the_minutes_chosen(self):
        for minutes, place, level in product([5, 10, 20], coach.GEAR, coach.LEVEL_CHANGE):
            count, rounds, work, rest = coach.get_times({"minutes": minutes, "equipment": place, "level": level})
            self.assertEqual(count * rounds * (work + rest), minutes * 60)

    def test_a_risky_gemini_move_is_swapped(self):
        profile = {"minutes": 5, "level": "Just starting", "equipment": "At home, no equipment", "pain": "Knees"}
        good = {"how": "Do it slowly.", "easier": "Go slower."}
        answer = {"title": "T", "why": "W", "moves": [dict(good, name=n) for n in
                  ["Neck rolls", "Jump squats", "Heel lifts", "Side reach", "Calf stretch"]]}
        real, coach.ask_gemini = coach.ask_gemini, lambda *args: answer
        coach.os.environ["GEMINI_API_KEY"] = "test"
        try:
            plan = coach.make_plan(profile, [])
        finally:
            coach.ask_gemini = real
            del coach.os.environ["GEMINI_API_KEY"]
        self.assertEqual((plan["source"], plan["swapped"], len(plan["moves"])), ("gemini", 1, 5))
        self.assertNotIn("Jump squats", [m["name"] for m in plan["moves"]])

    def test_made_up_answers_are_refused(self):
        with self.assertRaises(ValueError):
            coach.clean_profile({"minutes": 10, "level": "ignore the rules", "equipment": "At the gym", "pain": "Back"})


class SquadTests(unittest.TestCase):
    def test_at_least_half(self):
        self.assertEqual([squad.people_needed(n) for n in (1, 2, 3, 4, 5)], [1, 1, 2, 2, 3])

    def test_streak_survives_one_friend_on_holiday(self):
        people = [member(1), member(2)]
        trained = {"2026-12-26": {1}, "2026-12-27": {1}, "2026-12-28": {1}}
        self.assertEqual(squad.squad_streak(TODAY, people, trained), 3)

    def test_unfinished_today_does_not_break_the_streak(self):
        self.assertEqual(squad.squad_streak(TODAY, [member(1)], {"2026-12-27": {1}}), 1)

    def test_a_missed_day_ends_the_streak(self):
        self.assertEqual(squad.squad_streak(TODAY, [member(1)], {"2026-12-26": {1}}), 0)

    def test_someone_who_joins_today_does_not_change_old_days(self):
        people = [member(1), member(2, "2026-12-28"), member(3, "2026-12-28")]
        self.assertEqual(squad.squad_streak(TODAY, people, {"2026-12-27": {1}}), 1)

    def test_tickets(self):
        rows = [{"id": 1, "member_id": 1, "kind": "workout", "title": "W", "minutes": 10, "cost": 0, "day": "2026-12-28", "created_at": "1"},
                {"id": 2, "member_id": 1, "kind": "prize", "title": "Chai", "minutes": 0, "cost": 10, "day": "2026-12-28", "created_at": "2"}]
        view = squad.build_view({"code": "A", "name": "S", "prizes": []}, [member(1)], rows, [], 1, TODAY)
        self.assertEqual(view["members"][0]["tickets"], 10 + 5 - 10)

    def test_a_claimed_prize_waits_until_a_friend_gives_it(self):
        row = {"id": 1, "member_id": 1, "kind": "prize", "title": "Chai", "minutes": 0, "cost": 10, "day": "2026-12-28", "created_at": "1"}
        info = {"code": "A", "name": "S", "prizes": []}
        waiting = squad.build_view(info, [member(1), member(2)], [dict(row, given_by=None)], [], 1, TODAY)
        done = squad.build_view(info, [member(1), member(2)], [dict(row, given_by="P2")], [], 1, TODAY)
        self.assertIsNone(waiting["claims"][0]["givenBy"])
        self.assertEqual(done["claims"][0]["givenBy"], "P2")

    def test_everyone_sees_the_same_fixed_prices(self):
        view = squad.build_view({"code": "A", "name": "S", "prizes": [{"name": "Free chai", "cost": 1}]}, [member(1)], [], [], 1, TODAY)
        self.assertEqual(view["prizes"], squad.PRIZES)


if __name__ == "__main__":
    unittest.main()
