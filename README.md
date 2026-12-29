# AI-Powered Job Match & Skill-Gap Analyzer

A web app that compares a resume with a job description and shows the match score, matched skills and missing skills.

**Don't just claim skills, prove them.** Students often don't know which skills they lack for a job, and a resume can claim anything. This app also checks GitHub and LeetCode for evidence.

## How The Scores Work
| Score | Calculation |
|---|---|
| Claimed | Job skills found in the resume ÷ total job skills |
| Proven | Claimed job skills also seen on GitHub or LeetCode ÷ total job skills |
| AI meaning | Strong match = 1, partial = 0.5, none = 0, divided by the number of job requirements |

The GitHub check reads public repository names, descriptions, topics, main language and dependency files (`requirements.txt`, `package.json`, `pom.xml`, `Dockerfile`) of the 10 most recently updated projects. Forks are ignored.

| Proof level | Meaning |
|---|---|
| Strong | In the code of 2 or more projects, or 20+ LeetCode problems |
| Moderate | In 1 project, or 5+ LeetCode problems |
| Weak | Only mentioned in a name, description or topic |

## Features
- Upload a PDF or Word (.docx) resume, or paste its text
- Match score
- AI meaning match: finds related experience even when the words differ (all-MiniLM-L6-v2, runs locally)
- Matched and missing skills
- Study links for missing skills
- GitHub proof check: see which skills your public projects back up
- LeetCode check: problems solved, overall and in the job's languages
- Claimed score and proven score
- Proof level for every skill, with the files where it was seen
- Skills found on GitHub but missing from the resume
- Must-have score when a job lists "good to have" skills
- What-if score for skills you plan to learn
- A mini project suggestion for missing skills
- Interview questions for skills that are not proven yet
- Recruiter tab: rank up to 10 resumes for one job
- Download the result as a PDF report

## Tech Stack
React (Vite), FastAPI (Python), pypdf, python-docx, ONNX Runtime (all-MiniLM-L6-v2)

## Run Locally
You need Python 3.12 and Node.js. Then open http://localhost:5173.

Backend:

    cd backend
    python -m pip install -r requirements.txt
    python -m uvicorn app:app --reload

Frontend (new terminal):

    cd frontend
    npm install
    npm run dev

## Put It Online
Backend on Render (Web Service):
- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app:app --host 0.0.0.0 --port $PORT`
- Environment variables: `PYTHON_VERSION` = `3.12.10`, `ALLOWED_ORIGINS` = your Vercel address

Frontend on Vercel:
- Root Directory: `frontend`
- Environment variable: `VITE_API_URL` = your Render address

## Limitations
- Only 33 skills are recognised
- The AI match can be wrong; its thresholds were set on only a few samples
- A user can enter someone else's GitHub or LeetCode username
- GitHub allows about 60 lookups an hour without sign-in

## Next Steps
- Recognise more skills
- Verify that the GitHub account belongs to the user
- Read the source code itself for stronger proof
- Host it online

## Status
In development. Skills are found by keyword matching. A pre-trained AI model also compares the resume and job by meaning. The model (about 90 MB) downloads on first use.
