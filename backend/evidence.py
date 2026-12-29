# Reads dependency files from public repositories to see which tools a project really uses
import json
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
from urllib.request import Request, urlopen

MAX_REPOS = 10
PATHS = [
    "requirements.txt", "package.json", "pom.xml", "Dockerfile",
    "backend/requirements.txt", "backend/package.json", "backend/Dockerfile",
    "frontend/package.json", "client/package.json", "server/package.json",
]

PYTHON_PACKAGES = {
    "fastapi": ["fastapi"], "django": ["django"], "flask": ["flask"],
    "pandas": ["pandas"], "numpy": ["numpy"], "tensorflow": ["tensorflow", "machine learning"],
    "scikit-learn": ["machine learning"], "torch": ["machine learning"], "pymongo": ["mongodb"],
    "sqlalchemy": ["sql"], "psycopg2": ["sql"], "psycopg2-binary": ["sql"],
    "mysql-connector-python": ["sql"], "boto3": ["aws"], "kubernetes": ["kubernetes"],
}
NODE_PACKAGES = {
    "react": ["react"], "next": ["react"], "express": ["express.js", "node.js"],
    "mongoose": ["mongodb"], "mongodb": ["mongodb"], "typescript": ["typescript"],
    "mysql": ["sql"], "mysql2": ["sql"], "pg": ["sql"],
}

def skills_in_file(path, text):
    filename = path.split("/")[-1]
    if filename == "Dockerfile":
        return {"docker"}
    if filename == "pom.xml":
        return {"java", "spring boot"} if "spring-boot" in text else {"java"}
    if filename == "requirements.txt":
        skills = {"python"}
        for line in text.lower().splitlines():
            package = re.match(r"\s*([a-z0-9_.-]+)", line)
            if package:
                skills.update(PYTHON_PACKAGES.get(package.group(1), []))
        return skills
    try:
        data = json.loads(text)
        names = [*data.get("dependencies", {}), *data.get("devDependencies", {})]
    except (ValueError, TypeError, AttributeError):
        return set()
    skills = {"javascript"}
    for name in names:
        skills.update(NODE_PACKAGES.get(name, []))
    return skills

def fetch_file(username, repo, path):
    # raw files do not use up the GitHub API limit
    url = f"https://raw.githubusercontent.com/{username}/{quote(repo)}/HEAD/{path}"
    try:
        with urlopen(Request(url, headers={"User-Agent": "job-match-analyzer"}), timeout=5) as response:
            return response.read(200_000).decode("utf-8-sig", errors="replace")
    except Exception:
        return None  # most repositories simply do not have this file

def read_dependencies(username, repos):
    # repository name -> {skill: [files that show it]}
    names = [repo["name"] for repo in repos if not repo.get("fork")][:MAX_REPOS]
    wanted = [(name, path) for name in names for path in PATHS]
    with ThreadPoolExecutor(max_workers=20) as pool:
        texts = pool.map(lambda item: fetch_file(username, *item), wanted)
    found = {}
    for (name, path), text in zip(wanted, texts):
        if text is None:
            continue
        for skill in skills_in_file(path, text):
            found.setdefault(name, {}).setdefault(skill, []).append(path)
    return found
