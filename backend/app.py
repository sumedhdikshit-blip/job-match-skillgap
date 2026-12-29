import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from docx import Document

from ai import meaning_match, meaning_score
from evidence import read_dependencies
from jobtext import split_job, without_headings
from pypdf import PdfReader

# Each skill, with the different ways people write it
SKILLS = {
    "python": ["python"],
    "java": ["java"],
    "c": ["c"],
    "c++": ["c++", "cpp"],
    "sql": ["sql", "mysql"],
    "excel": ["excel"],
    "git": ["git", "github"],
    "html": ["html"],
    "css": ["css"],
    "javascript": ["javascript", "js"],
    "react": ["react", "reactjs", "react.js"],
    "node.js": ["node.js", "nodejs"],
    "mongodb": ["mongodb"],
    "docker": ["docker"],
    "fastapi": ["fastapi"],
    "power bi": ["power bi", "powerbi"],
    "machine learning": ["machine learning", "ml"],
    "typescript": ["typescript"],
    "express.js": ["express.js", "expressjs"],
    "django": ["django"],
    "flask": ["flask"],
    "spring boot": ["spring boot", "springboot"],
    "php": ["php"],
    "kotlin": ["kotlin"],
    "linux": ["linux"],
    "aws": ["aws", "amazon web services"],
    "azure": ["azure"],
    "kubernetes": ["kubernetes"],
    "pandas": ["pandas"],
    "numpy": ["numpy"],
    "tensorflow": ["tensorflow"],
    "tableau": ["tableau"],
    "figma": ["figma"],
}

# Where to start learning each skill
STUDY_LINKS = {
    "python": "https://docs.python.org/3/tutorial/",
    "java": "https://dev.java/learn/",
    "c": "https://www.w3schools.com/c/",
    "c++": "https://www.learncpp.com/",
    "sql": "https://www.w3schools.com/sql/",
    "excel": "https://support.microsoft.com/excel",
    "git": "https://git-scm.com/book/en/v2",
    "html": "https://developer.mozilla.org/en-US/docs/Web/HTML",
    "css": "https://developer.mozilla.org/en-US/docs/Web/CSS",
    "javascript": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    "react": "https://react.dev/learn",
    "node.js": "https://nodejs.org/en/learn",
    "mongodb": "https://learn.mongodb.com/",
    "docker": "https://docs.docker.com/get-started/",
    "fastapi": "https://fastapi.tiangolo.com/tutorial/",
    "power bi": "https://learn.microsoft.com/en-us/training/powerplatform/power-bi",
    "machine learning": "https://developers.google.com/machine-learning/crash-course",
    "typescript": "https://www.typescriptlang.org/docs/",
    "express.js": "https://expressjs.com/en/starter/installing.html",
    "django": "https://docs.djangoproject.com/en/stable/intro/tutorial01/",
    "flask": "https://flask.palletsprojects.com/en/stable/tutorial/",
    "spring boot": "https://spring.io/guides/gs/spring-boot",
    "php": "https://www.php.net/manual/en/getting-started.php",
    "kotlin": "https://kotlinlang.org/docs/getting-started.html",
    "linux": "https://ubuntu.com/tutorials/command-line-for-beginners",
    "aws": "https://aws.amazon.com/getting-started/",
    "azure": "https://learn.microsoft.com/en-us/training/azure/",
    "kubernetes": "https://kubernetes.io/docs/tutorials/",
    "pandas": "https://pandas.pydata.org/docs/getting_started/index.html",
    "numpy": "https://numpy.org/learn/",
    "tensorflow": "https://www.tensorflow.org/tutorials",
    "tableau": "https://www.tableau.com/learn/training",
    "figma": "https://help.figma.com/",
}

app = FastAPI()

# Which web pages may talk to this backend (set ALLOWED_ORIGINS when online)
ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip().rstrip("/") for origin in ALLOWED_ORIGINS.split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

class AnalyzeRequest(BaseModel):
    resume: str
    job: str

def skill_pattern(name):
    if name == "c":
        # "c" is one letter, so only count it in a list or before "programming"
        return r"(?<![\w.&-])c(?=[ \t]*(?:[,/|;)]|\r?$)|[ \t]+(?:and|programming|language)\b)"
    if name == "js":
        # do not count the "js" inside "node.js"
        return r"(?<!\w)(?<!\w\.)js(?!\w)"
    if name == "excel":
        # "excel at" and "excel in" are the verb, not the Microsoft tool
        return r"(?<!\w)excel(?!\w)(?![ \t]+(?:at|in)\b)"
    # match whole words only, so "git" is not found inside "digital"
    return r"(?<!\w)" + re.escape(name) + r"(?!\w)"

def find_skills(text):
    text = text.lower()
    found = set()
    for skill, names in SKILLS.items():
        for name in names:
            if re.search(skill_pattern(name), text, re.MULTILINE):
                found.add(skill)
    return found

@app.post("/meaning")
def meaning(data: AnalyzeRequest):
    try:
        result = meaning_match(data.resume, without_headings(data.job))
    except Exception as error:
        print("AI matching failed:", error)
        raise HTTPException(503, "AI matching is not available. The other results still work.")
    check_named_skills(result, find_skills(data.resume))
    return result

def check_named_skills(result, resume_skills):
    # similar sentences are not enough when a named skill is absent
    for match in result["matches"]:
        named = find_skills(match["requirement"])
        lacking = named - resume_skills
        match["lacking"] = sorted(lacking)
        if lacking == named and named:
            match["level"], match["evidence"] = "none", ""
        elif lacking and match["level"] == "strong":
            match["level"] = "partial"
    if result["matches"]:
        result["score"] = meaning_score(result["matches"])

class GitHubRequest(BaseModel):
    username: str

# GitHub language names that differ from our skill names
LANGUAGE_SKILLS = {"jupyter notebook": "python", "dockerfile": "docker"}

def github_username(value):
    # accepts "name" or "https://github.com/name"
    value = re.sub(r"^(https?://)?(www\.)?github\.com/", "", value.strip(), flags=re.IGNORECASE)
    value = value.strip("/")
    if not re.fullmatch(r"[A-Za-z0-9-]{1,39}", value):
        raise HTTPException(400, "Enter a GitHub username or profile link")
    return value

def fetch_repos(username):
    url = f"https://api.github.com/users/{username}/repos?per_page=100&type=owner&sort=pushed"
    request = Request(url, headers={"User-Agent": "job-match-analyzer"})
    try:
        with urlopen(request, timeout=10) as response:
            return json.load(response)
    except HTTPError as error:
        if error.code == 404:
            raise HTTPException(404, "GitHub user not found")
        if error.code in (403, 429):
            raise HTTPException(429, "GitHub limit reached. Try again in an hour.")
        raise HTTPException(502, "GitHub did not answer properly")
    except URLError:
        raise HTTPException(502, "Could not reach GitHub")

def build_proof(repos, dependencies=None):
    # proof: skill -> repositories that show it
    # levels: strong (code in 2+ repos), moderate (code in 1), weak (only mentioned)
    dependencies = dependencies or {}
    proof, coded, files = {}, {}, {}
    for repo in repos:
        if repo.get("fork"):
            continue  # a copied project does not prove a skill
        name = repo["name"]
        words = [name.replace("-", " ").replace("_", " "), repo.get("description") or ""]
        words += repo.get("topics") or []
        mentioned = find_skills("\n".join(words))
        in_code = {"git"}  # pushing a repository is itself use of git
        language = (repo.get("language") or "").lower()
        language = LANGUAGE_SKILLS.get(language, language)
        if language in SKILLS:
            in_code.add(language)
        for skill, paths in dependencies.get(name, {}).items():
            in_code.add(skill)
            files.setdefault(skill, []).extend(f"{name}/{path}" for path in paths)
        for skill in mentioned | in_code:
            proof.setdefault(skill, []).append(name)
        for skill in in_code:
            coded[skill] = coded.get(skill, 0) + 1
    levels = {}
    for skill in proof:
        count = coded.get(skill, 0)
        levels[skill] = "strong" if count >= 2 else "moderate" if count == 1 else "weak"
    return {"proof": proof, "levels": levels, "files": files}

def check_github(username):
    repos = fetch_repos(username)
    return build_proof(repos, read_dependencies(username, repos))

@app.post("/github")
def github(data: GitHubRequest):
    return check_github(github_username(data.username))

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

def job_priority(job):
    # skills the job must have, and skills that are only good to have
    must_text, optional_text = split_job(job)
    must = find_skills(must_text)
    return must, find_skills(optional_text) - must

@app.post("/analyze")
def analyze(data: AnalyzeRequest):
    resume_skills = find_skills(data.resume)
    job_skills = find_skills(data.job)
    matched = resume_skills & job_skills
    missing = job_skills - resume_skills
    score = round(len(matched) / len(job_skills) * 100) if job_skills else 0
    links = {skill: STUDY_LINKS[skill] for skill in missing}
    must, optional = job_priority(data.job)
    must_score = round(len(resume_skills & must) / len(must) * 100) if must and optional else None
    return {"score": score, "matched": sorted(matched), "missing": sorted(missing), "links": links,
            "optional": sorted(optional), "must_score": must_score}

class Resume(BaseModel):
    name: str
    text: str

class RankRequest(BaseModel):
    job: str
    resumes: list[Resume] = Field(max_length=10)

def github_link(text):
    # the first github.com/name written in a resume
    found = re.search(r"github\.com/([A-Za-z0-9-]{1,39})", text, re.IGNORECASE)
    return found.group(1) if found else None

def rank_resume(resume, job_skills, must=frozenset()):
    matched = find_skills(resume.text) & job_skills
    percent = lambda count: round(count / len(job_skills) * 100)
    row = {"name": resume.name, "claimed": percent(len(matched)), "proven": None,
           "missing": sorted(job_skills - matched), "note": "",
           "must": round(len(matched & must) / len(must) * 100) if must else None}
    username = github_link(resume.text)
    if not username:
        row["note"] = "No GitHub link in resume"
        return row
    try:
        proof = check_github(username)["proof"]
        row["proven"] = percent(len(matched & set(proof)))
    except HTTPException as error:
        row["note"] = error.detail
    return row

@app.post("/rank")
def rank(data: RankRequest):
    job_skills = find_skills(data.job)
    if not job_skills:
        raise HTTPException(400, "No skills I know were found in the job description")
    must, optional = job_priority(data.job)
    rows = [rank_resume(resume, job_skills, must if optional else set()) for resume in data.resumes]
    # must-have skills first (if the job separates them), then proven, then claimed
    rows.sort(key=lambda row: (row["must"] or 0, -1 if row["proven"] is None else row["proven"], row["claimed"]), reverse=True)
    return {"ranking": rows}

def read_pdf(file):
    reader = PdfReader(file)
    return "\n".join(page.extract_text() or "" for page in reader.pages)

def read_docx(file):
    document = Document(file)
    lines = [p.text for p in document.paragraphs]
    # many resumes keep skills inside tables
    for table in document.tables:
        for row in table.rows:
            lines += [cell.text for cell in row.cells]
    return "\n".join(lines)

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

@app.post("/extract")
def extract(file: UploadFile):
    if file.size and file.size > MAX_FILE_SIZE:
        raise HTTPException(413, "File is too big. The limit is 5 MB.")
    name = (file.filename or "").lower()
    try:
        text = read_docx(file.file) if name.endswith(".docx") else read_pdf(file.file)
    except Exception:
        raise HTTPException(400, "Could not read this file")
    return {"text": text}
