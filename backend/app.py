# A very small server. The app does its analysis in the browser; this exists only
# because LeetCode does not allow browsers to ask it directly.
import json
import os
import re
import time
from urllib.error import URLError
from urllib.request import Request, urlopen
from fastapi import FastAPI, HTTPException, Request as Incoming
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# the skills we count in LeetCode's language list
SKILLS = {"c", "c++", "java", "python", "javascript", "typescript", "php", "kotlin", "sql", "pandas", "c#", "golang", "rust", "ruby", "scala"}

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

# a username is tiny, so anything bigger is refused before it is read
MAX_BODY = 2000

@app.middleware("http")
async def small_requests(request, call_next):
    if request.method == "POST":
        length = request.headers.get("content-length", "")
        if not length.isdigit() or int(length) > MAX_BODY:
            return JSONResponse({"detail": "Request too large"}, status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"
    return response

# Which web pages may talk to this server (set ALLOWED_ORIGINS when online)
def allowed_origins(env):
    value = env.get("ALLOWED_ORIGINS", "")
    if env.get("RENDER") and not value.strip():
        raise RuntimeError("ALLOWED_ORIGINS is not set. Put the website address in the Render settings.")
    origins = [origin.strip().rstrip("/") for origin in (value or "http://localhost:5173").split(",")]
    if "*" in origins:
        raise RuntimeError("ALLOWED_ORIGINS must list addresses, not *")
    return origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(os.environ),
    allow_methods=["*"],
    allow_headers=["*"],
)

class LeetCodeRequest(BaseModel):
    username: str = Field(max_length=200)

# Kept in memory: enough for one small server, and empty again after a restart
CACHE_SECONDS = 600
LIMIT_PER_MINUTE = 15
# one person can use many addresses, so there is also one limit for everybody together
TOTAL_PER_MINUTE = 60
MAX_ENTRIES = 1000
answers = {}  # username -> (time, summary)
visits = {}  # visitor address -> times of recent requests
lookups = []  # times of recent requests to LeetCode

def forget_old(now):
    # usernames and addresses are not kept longer than they are needed
    for name in [name for name, (saved, _) in answers.items() if now - saved >= CACHE_SECONDS]:
        del answers[name]
    for address in [address for address, seen in visits.items() if now - seen[-1] >= 60]:
        del visits[address]

def visitor(request):
    # Render's front door overwrites True-Client-IP with the real address. X-Forwarded-For
    # can be typed by the visitor, and elsewhere so can True-Client-IP, so neither is trusted there.
    real = request.headers.get("true-client-ip", "") if os.environ.get("RENDER") else ""
    return real or (request.client.host if request.client else "")

def allow(address, now):
    recent = [seen for seen in visits.get(address, []) if now - seen < 60]
    if len(recent) >= LIMIT_PER_MINUTE:
        return False
    if len(visits) >= MAX_ENTRIES:
        visits.clear()
    visits[address] = recent + [now]
    return True

# LeetCode language names that differ from our skill names
LEETCODE_SKILLS = {"python3": "python", "mysql": "sql", "ms sql server": "sql", "oracle": "sql", "postgresql": "sql", "go": "golang"}

LEETCODE_QUERY = """query($username: String!) {
  matchedUser(username: $username) {
    languageProblemCount { languageName problemsSolved }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
}"""

def leetcode_username(value):
    # accepts "name" or "https://leetcode.com/u/name/"
    value = re.sub(r"[?#].*$", "", value.strip()).lstrip("@")
    value = re.sub(r"^(https?://)?(www\.)?leetcode\.com/(u/)?", "", value, flags=re.IGNORECASE)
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
    user = (data.get("data") or {}).get("matchedUser") if isinstance(data, dict) else None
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

@app.get("/health")
def health():
    return {"ok": True}

@app.post("/api/v1/leetcode")
def leetcode(data: LeetCodeRequest, request: Incoming):
    now = time.time()
    forget_old(now)
    if not allow(visitor(request), now):
        raise HTTPException(429, "Too many requests. Wait a minute and try again.")
    username = leetcode_username(data.username)
    saved = answers.get(username.lower())
    if saved and now - saved[0] < CACHE_SECONDS:
        return saved[1]
    lookups[:] = [seen for seen in lookups if now - seen < 60]
    if len(lookups) >= TOTAL_PER_MINUTE:
        raise HTTPException(429, "The LeetCode check is busy. Wait a minute and try again.")
    lookups.append(now)
    try:
        summary = leetcode_summary(fetch_leetcode(username))
    except (KeyError, TypeError, AttributeError, OSError):
        raise HTTPException(502, "Could not get data from LeetCode")
    if len(answers) >= MAX_ENTRIES:
        answers.clear()
    answers[username.lower()] = (now, summary)
    return summary
