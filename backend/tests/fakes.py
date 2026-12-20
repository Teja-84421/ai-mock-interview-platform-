"""In-memory stand-ins for Supabase and the LLM, used only by automated tests."""
import copy
import json
import re
import threading
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

UNIQUE = {
    "interview_answers": [("question_id",)], "answer_evaluations": [("answer_id",)],
    "interview_reports": [("interview_id",)], "recommendations": [("user_id", "topic")],
    "interview_questions": [("interview_id", "position")], "skill_performance": [("interview_id", "skill")],
    "profiles": [("id",)],
}
_counter = [0]


def _now():
    _counter[0] += 1  # strictly increasing so ordering by created_at is deterministic
    return datetime.now(timezone.utc).isoformat() + f"{_counter[0]:06d}"


class Query:
    def __init__(self, db, table):
        self.db, self.t = db, table
        self.op, self.payload, self.filters, self.ins, self.like = "select", None, [], [], None
        self.sort, self.rng, self.want_count, self.on_conflict = None, None, False, None

    def select(self, cols="*", count=None):
        self.op, self.want_count = "select", bool(count)
        return self

    def insert(self, data): self.op, self.payload = "insert", data; return self
    def update(self, data): self.op, self.payload = "update", data; return self
    def delete(self): self.op = "delete"; return self

    def upsert(self, data, on_conflict=None):
        self.op, self.payload, self.on_conflict = "upsert", data, on_conflict
        return self

    def eq(self, k, v): self.filters.append((k, v)); return self
    def in_(self, k, vals): self.ins.append((k, [str(x) for x in vals])); return self
    def ilike(self, k, pat): self.like = (k, pat.strip("%").lower()); return self
    def order(self, col, desc=False): self.sort = (col, desc); return self
    def range(self, a, b): self.rng = (a, b); return self
    def limit(self, n): self.rng = (0, n - 1); return self

    def _match(self, row):
        if any(str(row.get(k)) != str(v) if not isinstance(v, bool) else row.get(k) is not v for k, v in self.filters):
            return False
        if any(str(row.get(k)) not in vals for k, vals in self.ins):
            return False
        if self.like and self.like[1] not in str(row.get(self.like[0], "")).lower():
            return False
        return True

    def _check_unique(self, rows, new, ignore=None):
        for cols in UNIQUE.get(self.t, []):
            for r in rows:
                if r is not ignore and all(r.get(c) == new.get(c) for c in cols):
                    raise RuntimeError(f"duplicate key {cols}")

    def execute(self):
        rows = self.db.tables.setdefault(self.t, [])
        if self.op == "select":
            out = [r for r in rows if self._match(r)]
            total = len(out)
            if self.sort:
                out.sort(key=lambda r: (r.get(self.sort[0]) is None, r.get(self.sort[0])), reverse=self.sort[1])
            if self.rng:
                out = out[self.rng[0]: self.rng[1] + 1]
            return SimpleNamespace(data=copy.deepcopy(out), count=total if self.want_count else None)
        if self.op == "insert":
            items = self.payload if isinstance(self.payload, list) else [self.payload]
            created = []
            for item in items:
                row = {"id": str(uuid.uuid4()), "created_at": _now(), "updated_at": _now(), **copy.deepcopy(item)}
                if self.t == "interview_questions" or self.t == "question_rubrics":
                    pass
                self._check_unique(rows, row)
                rows.append(row)
                created.append(row)
            return SimpleNamespace(data=copy.deepcopy(created), count=None)
        if self.op == "upsert":
            items = self.payload if isinstance(self.payload, list) else [self.payload]
            keys = [k.strip() for k in (self.on_conflict or "id").split(",")]
            out = []
            for item in items:
                existing = next((r for r in rows if all(r.get(k) == item.get(k) for k in keys)), None)
                if existing:
                    existing.update(copy.deepcopy(item))
                    existing["updated_at"] = _now()
                    out.append(existing)
                else:
                    row = {"id": str(uuid.uuid4()), "created_at": _now(), "updated_at": _now(), **copy.deepcopy(item)}
                    rows.append(row)
                    out.append(row)
            return SimpleNamespace(data=copy.deepcopy(out), count=None)
        if self.op == "update":
            hit = [r for r in rows if self._match(r)]
            for r in hit:
                r.update(copy.deepcopy(self.payload))
                r["updated_at"] = _now()
            return SimpleNamespace(data=copy.deepcopy(hit), count=None)
        if self.op == "delete":
            hit = [r for r in rows if self._match(r)]
            self.db.tables[self.t] = [r for r in rows if r not in hit]
            if self.t in ("interviews", "resumes"):
                self.db.cascade(self.t, [r["id"] for r in hit])
            return SimpleNamespace(data=copy.deepcopy(hit), count=None)
        raise AssertionError(self.op)


class Bucket:
    def __init__(self, files): self.files = files
    def upload(self, path, data, opts=None): self.files[path] = data
    def download(self, path): return self.files[path]
    def remove(self, paths):
        for p in paths: self.files.pop(p, None)


class FakeSupabase:
    def __init__(self):
        self.tables, self.files = {}, {}
        self.tokens = {}  # token -> (user_id, email)
        self.auth = SimpleNamespace(get_user=self._get_user)
        self.storage = SimpleNamespace(from_=lambda bucket: Bucket(self.files))

    def _get_user(self, token):
        if token not in self.tokens:
            raise RuntimeError("invalid token")
        uid, email = self.tokens[token]
        return SimpleNamespace(user=SimpleNamespace(id=uid, email=email))

    def table(self, name): return Query(self, name)

    def cascade(self, parent, ids):
        ids = set(ids)
        if parent == "resumes":
            self.tables["resume_skills"] = [r for r in self.tables.get("resume_skills", []) if r["resume_id"] not in ids]
            return
        qs = [q["id"] for q in self.tables.get("interview_questions", []) if q["interview_id"] in ids]
        for t in ("interview_questions", "interview_answers", "answer_evaluations", "interview_reports", "skill_performance"):
            self.tables[t] = [r for r in self.tables.get(t, []) if r.get("interview_id") not in ids]
        self.tables["question_rubrics"] = [r for r in self.tables.get("question_rubrics", []) if r["question_id"] not in qs]

    def add_user(self, token, user_id, email):
        self.tokens[token] = (user_id, email)


QUESTION_BANK = [
    "What is the difference between a process and a thread in an operating system?",
    "Explain how a hash map handles collisions and what that means for lookup time.",
    "Describe the ACID properties of a database transaction with a real example.",
    "How does Python manage memory and what role does garbage collection play?",
    "Walk me through normalising a table into third normal form.",
    "Tell me about a time you resolved a disagreement inside a team.",
    "When would you choose a B-tree index over a hash index in PostgreSQL?",
    "What happens in the browser between typing a URL and seeing a page?",
    "Compare quicksort and mergesort in terms of complexity and stability.",
    "Explain what a deadlock is and list the conditions required for one to occur.",
    "How would you design a rate limiter for a public REST API?",
    "What are decorators in Python and where have you used them?",
    "Describe how TCP establishes a connection and ensures reliable delivery.",
    "Why do you want to work as a developer, and what motivates you daily?",
    "Explain polymorphism in object oriented programming using a short example.",
    "What is the purpose of virtual memory and how does paging work?",
    "Describe how you would debug a slow SQL query in production.",
    "How do you prioritise tasks when several deadlines collide?",
    "Explain the difference between a stack and a queue with practical uses.",
    "What is dependency injection and how does it improve testability?",
    "Describe a project you are proud of and the hardest bug you fixed in it.",
    "How does HTTPS protect data in transit between client and server?",
    "Explain Big-O notation and give examples of O(n log n) algorithms.",
    "What is the difference between inner join and left join with an example?",
]


class FakeProvider:
    """Deterministic LLM double that answers according to the prompt type."""
    def __init__(self):
        self.calls, self.fail_eval_for, self.mode, self.q_counter = [], set(), "ok", 0
        self._lock = threading.Lock()

    def complete(self, system, user, *, temperature=0.3, max_tokens=4000):
        with self._lock:
            self.calls.append(user)
        if self.mode == "garbage":
            return "not json at all"
        if self.mode == "down":
            from app.utils.errors import AIProviderError
            raise AIProviderError("down")
        if "Generate exactly" in user:
            n = int(re.search(r"Generate exactly (\d+)", user).group(1))
            topics = ["Python", "DBMS", "Operating Systems", "Data Structures", "Behavioral"]
            out = []
            for i in range(n):
                with self._lock:
                    self.q_counter += 1
                    n_q = self.q_counter
                text = QUESTION_BANK[n_q % len(QUESTION_BANK)] + f" (variant {n_q})"
                out.append({"question": text, "topic": topics[i % len(topics)], "category": "technical",
                            "expected_concepts": ["definition", "example", "trade-offs"],
                            "evaluation_criteria": "Check accuracy."})
            return json.dumps({"questions": out})
        if "<answer>" in user:
            answer = re.search(r"<answer>\n(.*?)\n</answer>", user, re.S).group(1)
            if any(tag in answer for tag in self.fail_eval_for):
                from app.utils.errors import AIProviderError
                raise AIProviderError("eval failed")
            good = "good" in answer
            s = 90 if good else 40
            return json.dumps({"correctness": s, "relevance": s, "depth": s, "clarity": s, "examples": s,
                               "strengths": ["Clear structure"] if good else [],
                               "weaknesses": [] if good else ["Shallow explanation"],
                               "missing_concepts": [] if good else ["normalization", "indexing"],
                               "deduction_explanation": "Because.", "improved_answer": "A better answer.",
                               "study_topics": ["Normalization"]})
        if "Per-question evaluation digest" in user:
            return json.dumps({"summary": "Decent effort.", "strengths": ["Clarity"], "weaknesses": ["Depth"],
                               "areas_to_improve": ["Indexing"], "study_topics": ["DBMS"]})
        if "subtopics" in user and "study plan" in system:
            topics = re.findall(r"^- (.+?) \(avg", user, re.M)
            return json.dumps({"topics": [{"topic": t, "subtopics": ["Functional dependencies", "1NF", "2NF"]} for t in topics]})
        if "practice interview questions" in user or "practice" in system:
            return json.dumps({"questions": ["Define 2NF?", "What is BCNF?"]})
        if "<resume>" in user:
            return json.dumps({"skills": ["Docker"], "programming_languages": ["Python"], "projects": [], "experience": [], "notes": []})
        raise AssertionError("Unexpected prompt: " + user[:80])
