# AI-Powered Job Match & Skill-Gap Analyzer

A web app that compares a resume with a job description and shows the match score, matched skills and missing skills.

## Features
- Upload a PDF or Word (.docx) resume, or paste its text
- Match score
- Matched and missing skills
- Study links for missing skills
- GitHub proof check: see which skills your public projects back up
- LeetCode check: problems solved, overall and in the job's languages
- Claimed score and proven score
- What-if score for skills you plan to learn
- A mini project suggestion for missing skills
- Interview questions for skills that are not proven yet
- Recruiter tab: rank up to 10 resumes for one job

## Tech Stack
React (Vite), FastAPI (Python), pypdf, python-docx

## Run Locally

Backend:

    cd backend
    python -m pip install fastapi uvicorn pypdf python-multipart python-docx
    python -m uvicorn app:app --reload

Frontend (new terminal):

    cd frontend
    npm install
    npm run dev

## Status
In development. Skills are currently found by keyword matching; AI matching is planned.
