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


PERSON = {"minutes": 10, "level": "Just starting", "focus": "Full body", "pain": "Nothing", "stop": "No time"}


class CoachTests(unittest.TestCase):
    def test_every_kind_of_person_gets_a_full_and_safe_workout(self):
        for answers in product(*coach.ALLOWED.values()):
            person = dict(zip(coach.ALLOWED, answers))
            count = coach.get_times(person)[0]
            ids = coach.build_list([], person["focus"], person["pain"], count, [])
            self.assertEqual(len(set(ids)), count, person)
            self.assertTrue(coach.MOVES[ids[0]]["warm"], person)
            for id in ids:
                self.assertNotIn(person["pain"], coach.MOVES[id]["avoid"])

    def test_workout_length_matches_the_minutes_chosen(self):
        for minutes, level, stop in product(coach.ALLOWED["minutes"], coach.ALLOWED["level"], coach.ALLOWED["stop"]):
            count, rounds, work, rest = coach.get_times(dict(PERSON, minutes=minutes, level=level, stop=stop))
            self.assertEqual(count * rounds * (work + rest), minutes * 60)

    def test_unknown_and_risky_gemini_choices_are_replaced(self):
        # "burpees" is not in our list, and chair squats are not for sore knees
        ids = coach.build_list(["march", "burpees", "chair-squats", "heel-raises", "punches"], "Full body", "Knees", 5, [])
        self.assertEqual(len(ids), 5)
        self.assertNotIn("burpees", ids)
        self.assertNotIn("chair-squats", ids)
        self.assertEqual(ids[:3], ["march", "heel-raises", "punches"])

    def test_at_least_half_of_the_moves_train_the_focus(self):
        ids = coach.build_list(["march", "punches", "arm-circles", "wall-plank", "heel-taps"], "Legs", "Nothing", 5, [])
        self.assertGreaterEqual(sum(coach.MOVES[id]["part"] == "Legs" for id in ids), 2)

    def test_not_the_same_area_two_days_in_a_row(self):
        self.assertEqual(coach.pick_focus("Legs", "Legs", "Nothing"), ("Core", "rest"))
        self.assertEqual(coach.pick_focus("Legs", "Core", "Nothing"), ("Legs", ""))
        self.assertEqual(coach.pick_focus("Full body", "Full body", "Back"), ("Full body", ""))

    def test_sore_shoulders_never_get_an_upper_body_day(self):
        self.assertEqual(coach.pick_focus("Upper body", None, "Shoulders"), ("Full body", "pain"))

    def test_made_up_answers_are_refused(self):
        with self.assertRaises(ValueError):
            coach.clean_profile(dict(PERSON, level="ignore the rules"))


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

    def test_a_streak_saver_rescues_one_missed_day(self):
        people, trained = [member(1)], {"2026-12-26": {1}, "2026-12-28": {1}}
        self.assertTrue(squad.can_save(TODAY, people, trained, set()))
        self.assertEqual(squad.squad_streak(TODAY, people, trained), 1)
        self.assertEqual(squad.squad_streak(TODAY, people, trained, {"2026-12-27"}), 3)
        self.assertFalse(squad.can_save(TODAY, people, trained, {"2026-12-27"}))

    def test_only_one_streak_saver_a_week(self):
        # Used on 22 Dec to rescue 21 Dec, so the next one is ready on 29 Dec
        self.assertEqual(squad.next_saver(TODAY, {"2026-12-21"}), "2026-12-29")
        self.assertIsNone(squad.next_saver(date(2026, 12, 29), {"2026-12-21"}))

    def test_nobody_can_buy_everything_before_day_66(self):
        most = squad.GOAL_DAYS * (squad.TICKETS_PER_WORKOUT + squad.SQUAD_BONUS)
        self.assertGreater(sum(prize["cost"] for prize in squad.PRIZES), most)

    def test_the_day_out_needs_66_squad_days(self):
        self.assertEqual(squad.demo_view("You", False, 0, TODAY, past_days=65)["squadDays"], 65)
        self.assertEqual(squad.demo_view("You", True, 0, TODAY, past_days=65)["squadDays"], 66)

    def test_everyone_sees_the_same_fixed_prices(self):
        view = squad.build_view({"code": "A", "name": "S", "prizes": [{"name": "Free chai", "cost": 1}]}, [member(1)], [], [], 1, TODAY)
        self.assertEqual(view["prizes"], squad.PRIZES)


if __name__ == "__main__":
    unittest.main()
