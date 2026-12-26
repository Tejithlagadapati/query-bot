import json

from app.config import ANSWER_MODEL, BASE_DIR
from app.rag import answer_from_docs

EVAL_DIR = BASE_DIR / "eval"


def load_json(name):
    with open(EVAL_DIR / name, encoding="utf-8") as file:
        return json.load(file)


def is_correct(answer, check):
    """All 'contains' phrases must appear, and no 'avoids' phrase may appear."""
    text = answer.lower()
    has_all = all(phrase.lower() in text for phrase in check["contains"])
    has_none = not any(phrase.lower() in text for phrase in check["avoids"])
    return has_all and has_none


def evaluate():
    questions = load_json("retrieval_questions.json")
    checks = load_json("rag_checks.json")
    answerable = [q for q in questions if q["source"]]
    unanswerable = [q for q in questions if not q["source"]]

    answer_from_docs(answerable[0]["question"])  # warm-up: loads the model, not timed

    correct = 0
    false_refusals = 0
    cited_right_file = 0
    extra_citations = 0
    seconds = []
    failures = []
    citation_issues = []

    for q in answerable:
        result = answer_from_docs(q["question"])
        seconds.append(result["seconds"])

        refused = result["refused_by"] is not None
        ok = (not refused) and is_correct(result["answer"], checks[str(q["id"])])
        if ok:
            correct += 1
        else:
            failures.append((q, result))
        if refused:
            false_refusals += 1
        if q["source"] in result["sources"]:
            cited_right_file += 1
        else:
            citation_issues.append((q, result))
        if set(result["sources"]) - {q["source"]}:
            extra_citations += 1

    refusals = {"distance": 0, "llm": 0}
    wrongly_answered = []
    for q in unanswerable:
        result = answer_from_docs(q["question"])
        if result["refused_by"]:
            refusals[result["refused_by"]] += 1
        else:
            wrongly_answered.append((q, result))

    total = len(answerable)
    print(f"Model: {ANSWER_MODEL}")
    print(f"Answer accuracy:       {correct}/{total}")
    print(f"False refusals:        {false_refusals}/{total}")
    print(f"Cited the right file:  {cited_right_file}/{total}")
    print(f"Answers with extra cited files: {extra_citations}/{total}")
    refused_total = refusals["distance"] + refusals["llm"]
    print(f"Correct refusals:      {refused_total}/{len(unanswerable)} "
          f"(distance {refusals['distance']}, llm {refusals['llm']})")
    print(f"Seconds per answer:    avg {sum(seconds) / total:.1f}, slowest {max(seconds):.1f}")

    if failures:
        print("\nFailed answerable questions (read these by hand):")
        for q, result in failures:
            print(f"  [{q['id']}] {q['question']}")
            print(f"       answer: {result['answer']!r}")
            print(f"       sources: {result['sources']}  refused_by: {result['refused_by']}")
    if citation_issues:
        print("\nCitation issues (expected source not in cited sources):")
        for q, result in citation_issues:
            print(f"  [{q['id']}] {q['question']}")
            print(f"       expected: {q['source']}")
            print(f"       sources:  {result['sources']}")
            print(f"       retrieved: {result['retrieved']}")
    if wrongly_answered:
        print("\nUnanswerable questions that got an answer:")
        for q, result in wrongly_answered:
            print(f"  [{q['id']}] {q['question']} -> {result['answer']!r}")


if __name__ == "__main__":
    evaluate()