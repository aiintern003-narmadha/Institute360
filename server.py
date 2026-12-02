from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct
import requests

OLLAMA_URL = "http://127.0.0.1:11434/api/chat"
CHAT_MODEL = "qwen2.5:3b"
COLLECTION = "institute360"

# Edit these: your real Institute 360 facts, one per line
DOCS = [
    "Institute 360 is an AI chat assistant built as a college project.",
    "Institute 360 has five assistants: General, Writer, Coder, Tutor and Analyst.",
    "Institute 360 lets users save replies to a Library and group chats into Projects.",
    "Institute 360 uses an embedding model and a Qdrant vector database to find relevant information.",
]

model = SentenceTransformer("all-MiniLM-L6-v2")
client = QdrantClient(path="server_data")

if client.collection_exists(COLLECTION):
    client.delete_collection(COLLECTION)
client.create_collection(
    collection_name=COLLECTION,
    vectors_config=VectorParams(size=384, distance=Distance.COSINE),
)
vectors = model.encode(DOCS)
client.upsert(
    collection_name=COLLECTION,
    points=[
        PointStruct(id=i, vector=v.tolist(), payload={"text": t})
        for i, (t, v) in enumerate(zip(DOCS, vectors))
    ],
)
print("Stored", len(DOCS), "texts in Qdrant")

app = FastAPI(title="Institute 360 REST API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])

class ChatRequest(BaseModel):
    messages: list[dict]
    system: str | None = None

@app.get("/")
def home():
    return {"message": "Institute 360 API"}

@app.post("/api/chat")
def chat(req: ChatRequest):
    question = req.messages[-1]["content"]
    hits = client.query_points(
        collection_name=COLLECTION,
        query=model.encode(question).tolist(),
        limit=3,
        with_payload=True,
    ).points
    context = [h.payload["text"] for h in hits if h.score > 0.35]

    system = req.system or "You are a helpful assistant."
    if context:
        system += "\nAnswer using these facts as true. Do not call them hypothetical:\n" + "\n".join(context)
    r = requests.post(OLLAMA_URL, json={
        "model": CHAT_MODEL,
        "messages": [{"role": "system", "content": system}, *req.messages],
        "stream": False,
        "options": {"temperature": 0.4, "num_predict": 400},
    })
    return {"reply": r.json()["message"]["content"]}