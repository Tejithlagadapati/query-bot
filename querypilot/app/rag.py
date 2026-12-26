import time
import re
import ollama

from app.config import ANSWER_MODEL, MAX_DISTANCE, TOP_K
from app.vector_store import search

REFUSAL = "I don't know based on the available documents."


def build_messages(question, hits):
    """Turn the question and the retrieved chunks into the prompt the LLM will read."""
    system_text = (
    "You answer questions about company policies using ONLY the context provided. "
    "Rules:\n"
    "1. Use only facts that appear in the context. Never use outside knowledge.\n"
    "2. After each fact, cite the chunk number in square brackets, for example [1]. "
    "Use only the numbers shown in the context.\n"
    "3. Copy numbers and conditions exactly as written. "
    "Keep words like 'above' and 'at least' unchanged.\n"
    "4. Always write a complete sentence that answers the question, then add the citation. "
    "Never reply with only a citation. "
    "Format: <one or two sentences answering the question> [chunk number]\n"
    f"5. If the context does not contain the answer, reply exactly: {REFUSAL}"
    )
    blocks = []
    for i, hit in enumerate(hits, start=1):
        blocks.append(f"[{i}] ({hit['source']})\n{hit['text']}")
    context = "\n\n".join(blocks)

    user_text = f"Context:\n{context}\n\nQuestion: {question}"

    return [
        {"role": "system", "content": system_text},
        {"role": "user", "content": user_text},
    ]

def extract_sources(answer, hits):
    """Map citations like [2] or [1, 3] in the answer back to source files."""
    sources = []
    for group in re.findall(r"\[([\d,\s]+)\]", answer):
        for number in re.findall(r"\d+", group):
            index = int(number)
            if 1 <= index <= len(hits):
                sources.append(hits[index - 1]["source"])
    return list(dict.fromkeys(sources))  # remove duplicates, keep order

def answer_from_docs(question):
    """Retrieve chunks, then ask the LLM to answer from them (or refuse)."""
    start = time.perf_counter()
    hits = search(question, k=TOP_K)

    # Layer 1: nothing found, or the best match is too far away -> refuse without calling the LLM
    if not hits or hits[0]["distance"] > MAX_DISTANCE:
        return {
            "answer": REFUSAL,
            "sources": [],
            "cited": False,
            "retrieved": [hit["source"] for hit in hits],
            "distances": [hit["distance"] for hit in hits],
            "refused_by": "distance",
            "seconds": time.perf_counter() - start,
        }   

    # Layer 2: the LLM answers from the chunks, and may still refuse by following rule 4
    messages = build_messages(question, hits)
    response = ollama.chat(
        model=ANSWER_MODEL,
        messages=messages,
        options={"temperature": 0, "seed": 0},
    )
    answer = response["message"]["content"].strip()

    refused_by = "llm" if answer.startswith("I don't know") else None
    sources = [] if refused_by else extract_sources(answer, hits)

    return {
        "answer": answer,
        "sources": sources,
        "cited": bool(sources),
        "retrieved": [hit["source"] for hit in hits],
        "distances": [hit["distance"] for hit in hits],
        "refused_by": refused_by,
        "seconds": time.perf_counter() - start,
    }


if __name__ == "__main__":
    questions = [
        "Who needs to approve a software purchase?",
        "How long do I have to submit a travel claim?",
        "What happens to cloud resources that have no project tag?",
        "What is the company's remote work policy?",
    ]
    
    for question in questions:
        result = answer_from_docs(question)
        print(f"\nQ: {question}")
        print(f"A: {result['answer']}")
        print(f"   sources: {result['sources']}")
        print(f"   refused_by: {result['refused_by']}  |  {result['seconds']:.1f} s")
        print(f"   cited: {result['cited']}  |  retrieved: {result['retrieved']}")