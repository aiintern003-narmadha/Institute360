import os
import chromadb
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sentence_transformers import SentenceTransformer

BASE = os.path.dirname(os.path.abspath(__file__))
model = SentenceTransformer("all-MiniLM-L6-v2")
collection = chromadb.PersistentClient(
    path=os.path.join(BASE, "vector_db")
).get_or_create_collection("docs", metadata={"hnsw:space": "cosine"})

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])

class Query(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=3, ge=1, le=10)

@app.post("/search")
def search(q: Query):
    n = collection.count()
    if n == 0:
        return {"results": []}
    vec = model.encode([q.question], normalize_embeddings=True).tolist()
    r = collection.query(query_embeddings=vec, n_results=min(q.top_k, n))
    return {"results": [
        {"text": d, "source": m["source"], "page": m["page"],
         "score": round(1 - dist, 3)}
        for d, m, dist in zip(r["documents"][0], r["metadatas"][0], r["distances"][0])
    ]}