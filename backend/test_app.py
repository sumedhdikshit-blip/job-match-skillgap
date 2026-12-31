# Run with: python -m unittest
import unittest
from unittest import mock
import app

USER = {
    "languageProblemCount": [{"languageName": "Python3", "problemsSolved": 7}, {"languageName": "Python", "problemsSolved": 3}],
    "submitStatsGlobal": {"acSubmissionNum": [{"difficulty": "All", "count": 10}]},
}


class Visitor:
    client = None

    def __init__(self, headers=None):
        self.headers = headers or {}


class ServerTests(unittest.TestCase):
    def setUp(self):
        app.answers.clear()
        app.visits.clear()
        app.lookups.clear()

    def ask(self, name):
        return app.leetcode(app.LeetCodeRequest(username=name), Visitor())

    def refused(self, name):
        with self.assertRaises(app.HTTPException) as caught:
            self.ask(name)
        return caught.exception.status_code

    def test_profile_link(self):
        self.assertEqual(app.leetcode_username("https://leetcode.com/u/Riya_1/?tab=x"), "Riya_1")

    def test_bad_name(self):
        self.assertEqual(self.refused("<script>"), 400)

    def test_summary_counts_python_once(self):
        with mock.patch.object(app, "fetch_leetcode", return_value=USER):
            self.assertEqual(self.ask("riya"), {"solved": {"all": 10}, "languages": {"python": 7}})

    def test_odd_reply_is_a_clear_error(self):
        with mock.patch.object(app, "fetch_leetcode", return_value={}):
            self.assertEqual(self.refused("riya"), 502)

    def test_typed_address_is_not_trusted(self):
        fake = Visitor({"true-client-ip": "1.2.3.4", "x-forwarded-for": "1.2.3.4"})
        with mock.patch.dict(app.os.environ, {}, clear=True):
            self.assertEqual(app.visitor(fake), "")
        with mock.patch.dict(app.os.environ, {"RENDER": "true"}):
            self.assertEqual(app.visitor(fake), "1.2.3.4")
            self.assertEqual(app.visitor(Visitor({"x-forwarded-for": "1.2.3.4"})), "")

    def test_old_data_is_forgotten(self):
        app.answers["riya"] = (0, {})
        app.visits["1.2.3.4"] = [0]
        app.forget_old(app.CACHE_SECONDS)
        self.assertEqual((app.answers, app.visits), ({}, {}))

    def test_wrong_settings_stop_the_start(self):
        for env in ({"RENDER": "true"}, {"ALLOWED_ORIGINS": "*"}):
            with self.assertRaises(RuntimeError):
                app.allowed_origins(env)
        self.assertEqual(app.allowed_origins({"ALLOWED_ORIGINS": "https://a.example/"}), ["https://a.example"])

    def test_rate_limit(self):
        with mock.patch.object(app, "fetch_leetcode", return_value=USER):
            for _ in range(app.LIMIT_PER_MINUTE):
                self.ask("riya")
            self.assertEqual(self.refused("riya"), 429)


if __name__ == "__main__":
    unittest.main()
