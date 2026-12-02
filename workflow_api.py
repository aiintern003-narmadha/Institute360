import os, json, threading
os.chdir(os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import rag_workflow as rag

original_ask = rag.ask_ollama

def general_ask(prompt):
    prompt = prompt.replace(
        "Answer ONLY using the provided context.\n"
        "If the answer is not available in the context, say you don't know.\n",
        "Use the context if it is relevant. Otherwise ignore it and "
        "answer from your general knowledge. If unsure, say so.\n"
        "Institute 360 has five assistants: General, Writer, Coder, "
        "Tutor and Analyst.\n")
    prompt = prompt.replace(
        "Cite sources using [Source 1], [Source 2], etc.",
        "Cite [Source 1], [Source 2] only if you used the context.")
    return original_ask(prompt)

rag.ask_ollama = general_ask

rag.download_document()
chunks = rag.build_chunks()
embedder = rag.SentenceTransformer(rag.EMBED_MODEL)
reranker = rag.CrossEncoder(rag.RERANK_MODEL)
vectors = rag.build_vector_db(chunks, embedder)
lock = threading.Lock()

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])

class Ask(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    conversation_id: str = Field(pattern=r"^[a-z0-9]{1,40}$")

@app.post("/ask")
def ask(a: Ask):
    if not a.question.strip():
        raise HTTPException(400, "Empty question")
    with lock:
        rag.HISTORY_FILE = f"history_{a.conversation_id}.json"
        history = {"conversation_id": a.conversation_id}
        if os.path.exists(rag.HISTORY_FILE):
            with open(rag.HISTORY_FILE, encoding="utf-8") as f:
                history = json.load(f)
        rag.answer_question(a.question, chunks, vectors,
                            embedder, reranker, history)
        last = history["messages"][-1]
    return {"answer": last["content"], "sources": last["sources"]}