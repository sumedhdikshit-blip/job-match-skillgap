# Separates "good to have" parts of a job description from the must-have parts
import re

OPTIONAL = re.compile(r"good[ -]to[ -]have|nice[ -]to[ -]have|preferred|bonus|optional|\b(?:a|is) plus\b", re.IGNORECASE)
HEADING = re.compile(
    r"^\W*(?:(?:good|nice)[ -]to[ -]have|preferred|bonus|optional|must[ -]have|required|requirements)"
    r"(?:\s+(?:skills|qualifications))?\s*:?\s*$",
    re.IGNORECASE,
)

def split_job(job):
    # returns (must-have text, good-to-have text)
    must, optional = [], []
    under_optional = False
    for line in job.splitlines():
        if HEADING.match(line):
            under_optional = bool(OPTIONAL.search(line))
            continue
        if not line.strip() or line.rstrip().endswith(":"):
            under_optional = False  # a new block starts
        for sentence in re.split(r"(?<=[.;!?])\s+", line):
            (optional if under_optional or OPTIONAL.search(sentence) else must).append(sentence)
    return "\n".join(must), "\n".join(optional)

def without_headings(job):
    # a heading such as "Good to have:" is not a requirement
    return "\n".join(line for line in job.splitlines() if not HEADING.match(line))
