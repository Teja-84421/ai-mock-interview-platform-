ROLES = [
    "Python Developer", "Java Developer", "Full Stack Developer", "Frontend Developer",
    "Backend Developer", "Software Engineer", "Data Analyst", "Machine Learning Engineer", "Other",
]
INTERVIEW_TYPES = ["technical", "hr", "mixed", "resume", "subject"]
DIFFICULTIES = ["beginner", "intermediate", "advanced"]
QUESTION_COUNTS = [5, 10, 15, 20]
DURATIONS = {5: [10, 15, 20], 10: [20, 30, 45], 15: [30, 45, 60], 20: [45, 60, 90]}
ANSWER_MODES = ["text", "voice"]  # voice = browser speech-to-text; answers are stored and scored as text
MAX_ANSWER_CHARS = 6000

# Scoring rubric (must total 1.0)
WEIGHTS = {"correctness": 0.40, "relevance": 0.20, "depth": 0.15, "clarity": 0.15, "examples": 0.10}
STRONG_THRESHOLD = 70.0
WEAK_THRESHOLD = 50.0
WEAK_TOPIC_THRESHOLD = 60.0

DISCLAIMER = ("AI-generated evaluations are estimates meant for practice. "
              "They are not definitive assessments or hiring decisions.")

PREFERRED_TOPICS = [
    "Python", "Java", "JavaScript", "TypeScript", "C++", "SQL", "Data Structures", "Algorithms",
    "DBMS", "Operating Systems", "Computer Networks", "OOP", "System Design", "Web Development",
    "React", "Machine Learning", "Statistics", "Data Analysis", "Software Engineering",
    "Behavioral", "Communication",
]
