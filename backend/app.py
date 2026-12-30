# A very small server. The app does its analysis in the browser; this exists only
# because LeetCode does not allow browsers to ask it directly.
import json
import os
import re
from urllib.error import URLError
from urllib.request import Request, urlopen
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# the skills we count in LeetCode's language list
SKILLS = {"c", "c++", "java", "python", "javascript", "typescript", "php", "kotlin", "sql", "pandas"}

app = FastAPI()

# Which web pages may talk to this server (set ALLOWED_ORIGINS when online)
ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip().rstrip("/") for origin in ALLOWED_ORIGINS.split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

class LeetCodeRequest(BaseModel):
    username: str

# LeetCode language names that differ from our skill names
LEETCODE_SKILLS = {"python3": "python", "mysql": "sql", "ms sql server": "sql", "oracle": "sql", "postgresql": "sql"}

LEETCODE_QUERY = """query($username: String!) {
  matchedUser(username: $username) {
    languageProblemCount { languageName problemsSolved }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
}"""

def leetcode_username(value):
    # accepts "name" or "https://leetcode.com/u/name/"
    value = re.sub(r"^(https?://)?(www\.)?leetcode\.com/(u/)?", "", value.strip(), flags=re.IGNORECASE)
    value = value.strip("/")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", value):
        raise HTTPException(400, "Enter a LeetCode username or profile link")
    return value

def fetch_leetcode(username):
    # LeetCode has no official API; this is what its own website uses
    body = json.dumps({"query": LEETCODE_QUERY, "variables": {"username": username}}).encode()
    headers = {"Content-Type": "application/json", "User-Agent": "job-match-analyzer"}
    try:
        with urlopen(Request("https://leetcode.com/graphql", body, headers), timeout=10) as response:
            data = json.load(response)
    except (URLError, ValueError):
        raise HTTPException(502, "Could not get data from LeetCode")
    user = (data.get("data") or {}).get("matchedUser")
    if not user:
        raise HTTPException(404, "LeetCode user not found")
    return user

def leetcode_summary(user):
    languages = {}
    for item in user["languageProblemCount"]:
        name = item["languageName"].lower()
        name = LEETCODE_SKILLS.get(name, name)
        if name in SKILLS:
            # one problem solved in both Python and Python3 should not count twice
            languages[name] = max(languages.get(name, 0), item["problemsSolved"])
    solved = {row["difficulty"].lower(): row["count"] for row in user["submitStatsGlobal"]["acSubmissionNum"]}
    return {"solved": solved, "languages": languages}

@app.post("/leetcode")
def leetcode(data: LeetCodeRequest):
    return leetcode_summary(fetch_leetcode(leetcode_username(data.username)))
