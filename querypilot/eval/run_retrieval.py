import json
import time

from app.config import BASE_DIR
from app.vector_store import search


QUESTIONS_PATH = BASE_DIR / "eval" / "retrieval_questions.json"
MAX_K = 5


def normalize(text):
    """Lowercase and collapse all whitespace, so line breaks don't break matching."""
    return " ".join(text.lower().split())


def find_rank(hits, source, must_contain):
    """Return the 1-based rank of the first correct hit, or None if there isn't one."""
    needle = normalize(must_contain)
    for rank, hit in enumerate(hits, start=1):
        if hit["source"] == source and needle in normalize(hit["text"]):
            return rank
    return None


def evaluate(search_fn=search, k=MAX_K):
    """Run every question through search_fn and print the metrics."""
    with open(QUESTIONS_PATH, encoding="utf-8") as file:
        questions = json.load(file)
    answerable = [q for q in questions if q["source"]]
    unanswerable = [q for q in questions if not q["source"]]  # NEW

    search_fn("warm up", k=1)  # the first call is slow (model loading), so don't time it

    ranks = []
    latencies = []
    misses = []
    answerable_distances = []  # NEW

    for q in answerable:
        start = time.perf_counter()
        hits = search_fn(q["question"], k=k)
        latencies.append(time.perf_counter() - start)

        rank = find_rank(hits, q["source"], q["must_contain"])
        ranks.append(rank)
        answerable_distances.append(hits[0]["distance"])  # NEW: best distance for this question
        if rank != 1:
            misses.append((q, rank, hits[0]))

    total = len(ranks)
    print(f"Questions evaluated: {total}\n")

    for cutoff in (1, 2, 3, 5):
        found = sum(1 for r in ranks if r is not None and r <= cutoff)
        print(f"Recall@{cutoff}: {found / total:.2f}  ({found}/{total})")

    mrr = sum(1 / r for r in ranks if r is not None) / total
    print(f"MRR:      {mrr:.2f}")

    latencies.sort()
    p95 = latencies[int(0.95 * (len(latencies) - 1))]
    print(f"Latency:  avg {sum(latencies) / total * 1000:.0f} ms, p95 {p95 * 1000:.0f} ms")

    # NEW: can a distance cutoff separate answerable from unanswerable questions?
    unanswerable_distances = []
    for q in unanswerable:
        hits = search_fn(q["question"], k=1)
        unanswerable_distances.append(hits[0]["distance"])

    if unanswerable_distances:
        print("\nBest distance per question (lower = closer match):")
        print("  answerable:   ", [f"{d:.3f}" for d in sorted(answerable_distances)])
        print("  unanswerable: ", [f"{d:.3f}" for d in sorted(unanswerable_distances)])
        print(f"  answerable range:   {min(answerable_distances):.3f} to {max(answerable_distances):.3f}")
        print(f"  unanswerable range: {min(unanswerable_distances):.3f} to {max(unanswerable_distances):.3f}")
        separable = max(answerable_distances) < min(unanswerable_distances)
        print(f"  Clean cutoff possible? {separable}")

    if misses:
        print("\nNot ranked first:")
        for q, rank, top_hit in misses:
            print(f"  [{q['id']}] {q['question']}")
            print(f"       correct rank: {rank}, expected {q['source']}")
            print(f"       ranked first: {top_hit['source']} -> {top_hit['text'][:60]!r}")


if __name__ == "__main__":
    evaluate()