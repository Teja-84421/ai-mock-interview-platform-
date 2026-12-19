"""Rule-based extraction of structured information from resume text.

Results are suggestions: students review and correct them before using them in interviews.
"""
import re

LANGUAGES = ["Python", "Java", "JavaScript", "TypeScript", "C++", "C#", "Go", "Rust", "Kotlin", "Swift",
             "PHP", "Ruby", "Scala", "Dart", "MATLAB", "SQL", "Bash", "R", "C"]
AMBIGUOUS_LANGS = {"C", "R", "Go"}  # only trusted inside a skills section
SKILLS = ["React", "Angular", "Vue", "Node.js", "Express", "Flask", "Django", "FastAPI", "Spring Boot",
          "Spring", "HTML", "CSS", "Tailwind CSS", "Bootstrap", "REST", "GraphQL", "PostgreSQL", "MySQL",
          "MongoDB", "SQLite", "Redis", "Supabase", "Firebase", "Docker", "Kubernetes", "Git", "GitHub",
          "Linux", "AWS", "Azure", "GCP", "CI/CD", "Jenkins", "Pandas", "NumPy", "Matplotlib", "Scikit-learn",
          "TensorFlow", "PyTorch", "Keras", "OpenCV", "NLP", "Machine Learning", "Deep Learning",
          "Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "OOP",
          "System Design", "Power BI", "Tableau", "Excel", "Statistics", "Data Analysis", "Agile", "JUnit",
          "Pytest", "Jest", "Postman", "Android", "Next.js", "Redux", "Hibernate", "Maven"]

HEADERS = {
    "education": {"education", "academic background", "academics", "educational qualifications", "qualifications"},
    "skills": {"skills", "technical skills", "key skills", "core competencies", "technologies", "tech stack"},
    "projects": {"projects", "academic projects", "personal projects", "key projects"},
    "experience": {"experience", "work experience", "internships", "internship", "professional experience",
                   "internship experience", "work history"},
    "certifications": {"certifications", "certificates", "licenses & certifications", "courses",
                       "certifications & courses", "achievements & certifications"},
    "other": {"summary", "objective", "profile", "career objective", "achievements", "awards", "interests",
              "hobbies", "languages", "references", "extracurricular activities", "declaration"},
}
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
BULLET_RE = re.compile(r"^\s*[\u2022\u25cf\u25aa\u2013\-*•·▪►]+\s*")


def _header_of(line: str):
    key = re.sub(r"[^a-z& ]", "", line.lower()).strip()
    if not key or len(key) > 40:
        return None
    for section, names in HEADERS.items():
        if key in names:
            return section
    return None


def _sections(text: str) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    current = None
    for raw in text.splitlines():
        line = raw.strip()
        section = _header_of(line) if line else None
        if section:
            current = section
            out.setdefault(section, [])
        elif current is not None:
            out[current].append(raw.rstrip())
    return out


def _entries(lines: list[str], limit: int = 10) -> list[str]:
    blocks, cur = [], []
    for line in lines:
        if not line.strip():
            if cur:
                blocks.append(cur)
                cur = []
        else:
            cur.append(BULLET_RE.sub("", line.strip()))
    if cur:
        blocks.append(cur)
    if len(blocks) <= 1 and blocks and len(blocks[0]) > 3:
        blocks = [[ln] for ln in blocks[0]]  # one dense block: one entry per line
    entries = [" ".join(b)[:300] for b in blocks]
    return [e for e in entries if len(e) > 2][:limit]


def _find_known(text: str, names: list[str], skip: set[str]) -> list[str]:
    found = []
    for name in names:
        if name in skip:
            continue
        pattern = r"(?<![A-Za-z0-9+#.])" + re.escape(name) + r"(?![A-Za-z0-9+#])"
        if re.search(pattern, text, flags=re.IGNORECASE):
            found.append(name)
    return found


def _guess_name(text: str) -> str | None:
    for line in [ln.strip() for ln in text.splitlines() if ln.strip()][:6]:
        words = line.split()
        if 2 <= len(words) <= 4 and all(re.fullmatch(r"[A-Za-z.'\-]+", w) for w in words) and not _header_of(line):
            return line.title() if line.isupper() else line
    return None


def extract_resume_info(text: str) -> dict:
    sections = _sections(text)
    skill_tokens = [t.strip() for t in re.split(r"[,;|\n•·▪:]+", " ".join(sections.get("skills", []))) if t.strip()]
    token_set = {t.lower() for t in skill_tokens}

    languages = _find_known(text, LANGUAGES, AMBIGUOUS_LANGS)
    languages += [lang for lang in AMBIGUOUS_LANGS if lang.lower() in token_set]
    skills = _find_known(text, SKILLS, set())
    languages = [lang for lang in LANGUAGES if lang in languages]  # stable, canonical order
    email = EMAIL_RE.search(text)
    return {
        "full_name": _guess_name(text),
        "email": email.group(0) if email else None,
        "education": _entries(sections.get("education", [])),
        "projects": _entries(sections.get("projects", [])),
        "experience": _entries(sections.get("experience", [])),
        "certifications": _entries(sections.get("certifications", [])),
        "skills": skills,
        "programming_languages": languages,
    }
