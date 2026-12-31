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
React (Vite), Transformers.js, pdf.js, Mammoth, FastAPI (only for LeetCode), Supabase (optional accounts), Gemini, OpenAI, Claude, Groq and xAI APIs (optional)

## Accounts (optional)
Analysis and ranking work without an account. An account only adds **saved history**: the person presses "Save to my history", and can delete one result, all of them, or the account.

Saved: the first line of the job, scores, skill names, and for recruiters the resume file names. Never the resume itself. Accounts use [Supabase](https://supabase.com) (free plan); passwords go straight to it.

**Set up**
1. Create a project at supabase.com.
2. SQL Editor: paste `supabase/migrations/0001_saved_analyses.sql` and press Run. Later changes go in new numbered files, run in order.
3. Authentication > Providers > Email: keep "Confirm email" on and set the minimum password length to **15** (the app asks for 15 too, but only this server setting stops someone who skips the page). Blocking known leaked passwords needs the paid Pro plan.
4. Authentication > URL Configuration: set Site URL to the website address, and add it (and `http://localhost:5173` for your computer) to Redirect URLs. Confirm and reset links open there.
5. Project Settings > API: copy the URL and the **anon / publishable** key into `frontend/.env.local` or Vercel. Never the secret or `service_role` key; the build stops if you do.
6. Before real users: add your own email sender (Authentication > SMTP), because the built-in one sends about 2 emails an hour and only to your own team.
7. A free project is paused after a week of little use. Open the dashboard before a demo and restore it if needed.

**Check it works on the real project** (do this before real people use it)

*Data separation, by script.* In Authentication > Users > Add user, make two test accounts with "Auto Confirm" on. Then, in PowerShell inside `frontend` (use your own values, and do not save them in a file in this folder):

    $env:SUPABASE_URL="https://your-project.supabase.co"
    $env:SUPABASE_ANON_KEY="your-anon-or-publishable-key"
    $env:TEST_EMAIL_A="first test email"
    $env:TEST_PASSWORD_A="its password"
    $env:TEST_EMAIL_B="second test email"
    $env:TEST_PASSWORD_B="its password"
    npm run check:supabase

It must print 8 lines starting with PASS. It adds one row and removes it again.

*Email and sign-in, by hand*, with your own address on the website:
1. Sign up. The confirmation email arrives, and its link opens the site.
2. Sign in, save a result, reload the page: the result is still under My account.
3. Sign out: the history is gone from the screen.
4. "Forgot password?": open the link, set a new password, sign in with it. The old one is refused.
5. Open the same reset link again: the site says the link is old or already used.
6. Delete my account: signing in again is refused.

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

## Settings
| Name | Where | What it is |
|---|---|---|
| `VITE_API_URL` | Website (Vercel) | Address of the LeetCode server. Public, not a secret |
| `VITE_SUPABASE_URL` | Website (Vercel) | Supabase project address. Optional |
| `VITE_SUPABASE_ANON_KEY` | Website (Vercel) | Supabase public key. Optional, set with the URL |
| `ALLOWED_ORIGINS` | Server (Render) | Website addresses allowed to call the server. Required on Render |
| `RENDER` | Set by Render itself | Lets the server read the visitor's real address |

Examples are in `frontend/.env.example` and `backend/.env.example`. Everything starting with `VITE_` is visible to visitors. The project needs no secret key.

Build and start: `npm run build` then `npm run preview` in `frontend` (Vercel does the build itself); the server starts with `uvicorn app:app --host 0.0.0.0 --port 8000 --no-proxy-headers` and answers `/health`.

## Privacy and Security
**In place**
- Resumes are read in the browser; no file is uploaded or gets a web address
- Only PDF and Word files, 5 MB each, checked by content; huge unpacked Word files are refused
- Accounts are handled by Supabase; row level security lets each person read and delete only their own results, and the browser cannot set the owner
- Nothing is stored unless the person presses Save
- Content Security Policy and other security headers on the website
- The server accepts only a username, limits request size and rate, and hides its API pages
- "Clear everything" (under "Privacy and your data") or a refresh removes what the page holds

**Not included**
- Admin pages, payments and two-step sign-in
- CAPTCHA on sign-up (Supabase can add one). Sign-in rate limits are Supabase's own
- A check against leaked passwords (Supabase Pro plan only)
- A full privacy notice and contact address for real users (India's data protection law, DPDP, is being phased in)
- The AI key is the user's own. It stays in the page's memory and goes straight to the AI company
- No prompt fully stops text in a document from influencing an AI answer

## Tests
    cd frontend
    npm test

    cd backend
    python -m unittest

It also runs automatic accessibility rules (axe) on the main screens. Colour contrast, keyboard use and screen readers still need a manual check.

`npm test` also runs the database migration in an in-memory Postgres and tries to break its access rules, and clicks through sign-up, sign-in, reset and history against a stand-in for Supabase. It does not replace one manual check with a real project.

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
- Show progress over time from the saved history
