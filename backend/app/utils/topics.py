"""Canonical topic names so skill analysis groups related questions together."""
from .constants import PREFERRED_TOPICS

_ALIASES = {
    "dbms": "DBMS", "database": "DBMS", "databases": "DBMS", "database management system": "DBMS",
    "database management systems": "DBMS", "sql": "SQL",
    "os": "Operating Systems", "operating system": "Operating Systems", "operating systems": "Operating Systems",
    "cn": "Computer Networks", "networking": "Computer Networks", "computer networks": "Computer Networks",
    "computer networking": "Computer Networks", "networks": "Computer Networks",
    "oop": "OOP", "oops": "OOP", "object oriented programming": "OOP",
    "object-oriented programming": "OOP", "dsa": "Data Structures", "data structure": "Data Structures",
    "data structures": "Data Structures", "algorithm": "Algorithms", "algorithms": "Algorithms",
    "hr": "Behavioral", "behavioural": "Behavioral", "behavioral": "Behavioral",
    "ml": "Machine Learning", "machine learning": "Machine Learning",
    "js": "JavaScript", "javascript": "JavaScript", "ts": "TypeScript", "typescript": "TypeScript",
    "python": "Python", "java": "Java", "c++": "C++", "react": "React", "reactjs": "React",
    "system design": "System Design", "web development": "Web Development",
}
_PREFERRED = {t.lower(): t for t in PREFERRED_TOPICS}


def normalize_topic(raw: str) -> str:
    text = " ".join((raw or "").strip().split())[:60]
    if not text:
        return "General"
    key = text.lower()
    if key in _ALIASES:
        return _ALIASES[key]
    if key in _PREFERRED:
        return _PREFERRED[key]
    return text if any(c.isupper() for c in text) else text.title()
