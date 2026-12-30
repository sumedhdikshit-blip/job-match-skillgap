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

    def test_rate_limit(self):
        with mock.patch.object(app, "fetch_leetcode", return_value=USER):
            for _ in range(app.LIMIT_PER_MINUTE):
                self.ask("riya")
            self.assertEqual(self.refused("riya"), 429)


if __name__ == "__main__":
    unittest.main()
