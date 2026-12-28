# AI-Powered Job Match & Skill-Gap Analyzer

A web app that compares a resume with a job description and shows the match score, matched skills and missing skills.

## Features
- Upload a PDF or Word (.docx) resume, or paste its text
- Match score
- AI meaning match: finds related experience even when the words differ (all-MiniLM-L6-v2, runs locally)
- Matched and missing skills
- Study links for missing skills
- GitHub proof check: see which skills your public projects back up
- LeetCode check: problems solved, overall and in the job's languages
- Claimed score and proven score
- What-if score for skills you plan to learn
- A mini project suggestion for missing skills
- Interview questions for skills that are not proven yet
- Recruiter tab: rank up to 10 resumes for one job
- Download the result as a PDF report

## Tech Stack
React (Vite), FastAPI (Python), pypdf, python-docx, ONNX Runtime (all-MiniLM-L6-v2)

## Run Locally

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

## Status
In development. Skills are found by keyword matching. A pre-trained AI model also compares the resume and job by meaning. The model (about 90 MB) downloads on first use.
