# AI-Powered Job Match & Skill-Gap Analyzer

**Don't just claim skills, prove them.** A web app that compares a resume with a job description, shows matched and missing skills, and checks GitHub and LeetCode for evidence.

The analysis runs **in the user's browser**, so the server has very little work and resumes are never uploaded to it.

## Features
- Step-by-step screens, drag and drop, light and dark mode, works on phones
- Upload a PDF or Word (.docx) resume, or paste its text; "Try a sample" fills in a made-up one
- Claimed, proven, must-have and AI meaning scores
- Proof level for every skill, with the files where it was seen
- Skills found on GitHub or LeetCode but missing from the resume
- Study links, what-if score, mini project idea and interview questions
- AI coach with your own API key (Gemini, OpenAI, Claude, Groq or Grok): better resume lines, a 4-week roadmap and a mock interview
- Resume check: missing sections, weak phrases, buzzwords and lines without numbers. It does not try to detect AI writing
- AI resume review and "Make it sound like me" rewrite, with your own key
- Defend your code: the AI asks questions about a file from your own GitHub repository
- Stronger proof: shows how many commits you wrote and when; code without your commits counts as weak
- "Copy prompt" for people who prefer another AI
- Recruiter tab: rank up to 10 resumes for one job
- Download the result as a PDF report

## How The Scores Work
| Score | Calculation |
|---|---|
| Claimed | Job skills found in the resume ÷ total job skills |
| Proven | Claimed job skills also seen on GitHub or LeetCode ÷ total job skills |
| Must-have | Like claimed, without "good to have" skills |
| AI meaning | Strong match = 1, partial = 0.5, none = 0, divided by the number of job requirements |

The GitHub check reads public repository names, descriptions, topics, main language and dependency files (`requirements.txt`, `package.json`, `pom.xml`, `Dockerfile`) of the 10 most recently updated projects. Forks are ignored.

| Proof level | Meaning |
|---|---|
| Strong | In the code of 2 or more projects with 5+ of your commits, or 20+ LeetCode problems |
| Moderate | In 1 project, or 5+ LeetCode problems |
| Weak | Only mentioned in a name, description or topic, or no commit in that code is linked to you. Does not count as proven |

## Where Things Run
| Work | Where | What is sent out |
|---|---|---|
| Reading files, matching skills, scores, ranking | Browser | Nothing |
| AI meaning match (all-MiniLM-L6-v2) | Browser | Nothing; the model and its runtime are downloaded once |
| GitHub check | Browser to GitHub | The username |
| LeetCode check | Small FastAPI server | The username |
| AI coach (optional) | Browser to the chosen AI company | Resume and job text, with the user's own key |

The API key is kept only in the page's memory and is gone after a refresh. Emails, phone numbers and links are removed from the resume before it is sent, but names may remain. On Gemini's free tier Google may use and review what is sent, and Gemini API users must be 18 or older.

## Tech Stack
React (Vite), Transformers.js, pdf.js, Mammoth, FastAPI (only for LeetCode), Gemini, OpenAI, Claude, Groq and xAI APIs (optional)

## Run Locally
You need Node.js, and Python 3.12 for the LeetCode check. Then open http://localhost:5173.

App:

    cd frontend
    npm install
    npm run dev

LeetCode server (optional, new terminal):

    cd backend
    python -m pip install -r requirements.txt
    python -m uvicorn app:app --reload

## Put It Online
Both services have free plans. Do the server first, because the website needs its address.

**1. LeetCode server on Render** (optional: without it the site works and only hides the LeetCode box)
1. Sign in at render.com with GitHub, choose New > Blueprint and pick this repository. It reads `render.yaml`.
2. It asks for `ALLOWED_ORIGINS`. Type any address for now, for example `https://example.com`.
3. Copy the server address, such as `https://job-match-leetcode.onrender.com`.

**2. Website on Vercel**
1. Sign in at vercel.com with GitHub and import this repository.
2. Set Root Directory to `frontend`.
3. Add the environment variable `VITE_API_URL` with the server address.
4. Deploy and copy the website address.

**3. Connect them**
In Render, set `ALLOWED_ORIGINS` to the website address (no `/` at the end) and redeploy.

**4. Check the live site**
- `<server address>/health` shows `{"ok":true}`
- "Try a sample" shows all the scores, including AI meaning
- A GitHub and a LeetCode username give a proven score
- A PDF resume uploads, and Download PDF works
- The AI coach answers with your own key

Notes:
- Render's free server sleeps when unused, so the first LeetCode check can take about a minute.
- `frontend/vercel.json` lists the only places the page may talk to. If the server is not on `onrender.com`, or you add an AI provider, add its address there.

## Tests
    cd frontend
    npm test

    cd backend
    python -m unittest

GitHub runs both on every pull request and every push to main (`.github/workflows/test.yml`).

## Limitations

- The app cannot check that a GitHub or LeetCode profile belongs to the person
- Copied code pushed as your own repository, or changed commit dates, can still pass
- Scores count words, so keyword stuffing and "I do not know Python" still count as claimed
- Only 74 skills are recognised, mostly for software and data jobs
- The AI match and the AI coach can be wrong
- The first AI run downloads the model, so it is slower
- Scores do not read the source code, and account ownership is not verified
- GitHub allows about 60 lookups an hour for each user without sign-in

## Next Steps
- Recognise more skills
- Verify that the GitHub account belongs to the user
- Read the source code for stronger proof
- Save a student's progress over time
