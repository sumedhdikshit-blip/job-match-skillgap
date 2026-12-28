import re
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from docx import Document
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

# Allow the React page (port 5173) to talk to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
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

@app.post("/analyze")
def analyze(data: AnalyzeRequest):
    resume_skills = find_skills(data.resume)
    job_skills = find_skills(data.job)
    matched = resume_skills & job_skills
    missing = job_skills - resume_skills
    score = round(len(matched) / len(job_skills) * 100) if job_skills else 0
    links = {skill: STUDY_LINKS[skill] for skill in missing}
    return {"score": score, "matched": sorted(matched), "missing": sorted(missing), "links": links}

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

@app.post("/extract")
def extract(file: UploadFile):
    name = (file.filename or "").lower()
    try:
        text = read_docx(file.file) if name.endswith(".docx") else read_pdf(file.file)
    except Exception:
        raise HTTPException(400, "Could not read this file")
    return {"text": text}
