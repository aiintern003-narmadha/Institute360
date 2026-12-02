import os
import re
import hashlib
import requests

from pypdf import PdfReader
from sentence_transformers import SentenceTransformer
import chromadb


# ---------- CONFIGURATION ----------

URL = "https://arxiv.org/pdf/1706.03762"

DOC_PATH = "sample_docs/attention.pdf"
DB_PATH = "vector_db"
COLLECTION = "docs"

CHUNK_WORDS = 200
OVERLAP = 40

REMOVE_AT_END = False


# ---------- 1. COLLECT DOCUMENT ----------

def collect(url, path):

    os.makedirs(os.path.dirname(path), exist_ok=True)

    if not os.path.exists(path):

        print(f"\n[1] Downloading PDF: {url}")

        response = requests.get(
            url,
            timeout=60,
            headers={"User-Agent": "Mozilla/5.0"}
        )

        response.raise_for_status()

        with open(path, "wb") as file:
            file.write(response.content)

    print(f"[1] Document collected: {path}")

    return [path]


# ---------- 2. EXTRACT TEXT ----------

def extract(path):

    reader = PdfReader(path)

    pages = []

    for i, page in enumerate(reader.pages):

        text = page.extract_text() or ""

        pages.append((i + 1, text))

    print(f"[2] Extracted {len(pages)} pages")

    return pages


# ---------- 3. CLEAN AND NORMALIZE ----------

def clean(text):

    text = text.replace("\x00", " ")

    # Fix hyphenated line breaks
    text = re.sub(r"-\n(\w)", r"\1", text)

    # Preserve paragraph breaks
    text = re.sub(r"\n{2,}", "\n\n", text)

    # Join wrapped lines
    text = re.sub(r"(?<!\n)\n(?!\n)", " ", text)

    # Remove extra spaces
    text = re.sub(r"[ \t]+", " ", text)

    return text.strip()


# ---------- 4. CHUNK TEXT ----------

def chunk(text, size=CHUNK_WORDS, overlap=OVERLAP):

    words = text.split()

    step = size - overlap

    chunks = []

    for i in range(0, len(words), step):

        part = words[i:i + size]

        if part:
            chunks.append(" ".join(part))

    return chunks


# ---------- 5. GENERATE METADATA ----------

def file_hash(path):

    with open(path, "rb") as file:

        return hashlib.sha256(file.read()).hexdigest()


def build_records(path, pages):

    source = os.path.basename(path)

    doc_hash = file_hash(path)

    ids = []
    texts = []
    metadatas = []

    n = 0

    for page_no, raw_text in pages:

        cleaned_text = clean(raw_text)

        chunks = chunk(cleaned_text)

        for c in chunks:

            ids.append(f"{source}::{n}")

            texts.append(c)

            metadatas.append({

                "source": source,
                "page": page_no,
                "chunk_index": n,
                "doc_hash": doc_hash

            })

            n += 1

    print(
        f"[3-5] Cleaning completed. "
        f"Created {len(texts)} chunks with metadata."
    )

    return ids, texts, metadatas


# ---------- 6. GENERATE EMBEDDINGS ----------

print("\nLoading embedding model...")

model = SentenceTransformer("all-MiniLM-L6-v2")


def embed(texts):

    if not texts:
        return []

    vectors = model.encode(
        texts,
        show_progress_bar=True,
        normalize_embeddings=True
    )

    print(
        f"[6] Generated {len(vectors)} embeddings. "
        f"Dimension: {vectors.shape[1]}"
    )

    return vectors.tolist()


# ---------- 7. CONNECT TO CHROMADB ----------

client = chromadb.PersistentClient(
    path=DB_PATH
)

collection = client.get_or_create_collection(

    name=COLLECTION,

    metadata={
        "hnsw:space": "cosine"
    }

)


# ---------- 8. REMOVE DOCUMENT ----------

def remove_document(source):

    collection.delete(
        where={
            "source": source
        }
    )

    print(f"[8] Removed all chunks of {source}")


# ---------- 9. INSERT / UPDATE DOCUMENT ----------

def upsert_document(path):

    source = os.path.basename(path)

    new_hash = file_hash(path)

    existing = collection.get(

        where={
            "source": source
        },

        limit=1

    )

    # Check whether document already exists
    if existing["ids"]:

        old_hash = existing["metadatas"][0]["doc_hash"]

        if old_hash == new_hash:

            print(
                f"[8] {source} is unchanged. "
                "Skipping re-indexing."
            )

            return

        else:

            print(
                f"[8] {source} has changed. "
                "Updating document."
            )

            remove_document(source)

    # Extract document
    pages = extract(path)

    # Clean, chunk and generate metadata
    ids, texts, metadatas = build_records(
        path,
        pages
    )

    if not texts:

        print("No text found in PDF. Skipping storage.")

        return

    # Generate embeddings
    vectors = embed(texts)

    # Store in ChromaDB
    collection.upsert(

        ids=ids,

        documents=texts,

        metadatas=metadatas,

        embeddings=vectors

    )

    print(
        f"[7] Successfully stored {len(ids)} "
        f"vectors in ChromaDB collection '{COLLECTION}'."
    )


# ---------- 10. RUN PIPELINE ----------

if __name__ == "__main__":

    print("\n========== DOCUMENT PROCESSING PIPELINE ==========")

    # Collect document
    files = collect(URL, DOC_PATH)

    # Process and store document
    for path in files:

        upsert_document(path)

    # Display total chunks
    print("\nTotal chunks in database:", collection.count())

    # ---------- SEMANTIC SEARCH ----------

    query = "What is self-attention?"

    print("\n========== SEMANTIC SEARCH ==========")

    query_vector = embed([query])

    results = collection.query(

        query_embeddings=query_vector,

        n_results=min(3, collection.count())

    )

    print(f"\nQuery: {query}")

    print("-" * 60)

    for doc, meta, distance in zip(

        results["documents"][0],

        results["metadatas"][0],

        results["distances"][0]

    ):

        score = 1 - distance

        print(
            f"\nSource: {meta['source']}"
            f"\nPage: {meta['page']}"
            f"\nSimilarity Score: {score:.3f}"
        )

        print("\nContent:")

        print(doc[:300] + "...")

        print("-" * 60)

    # ---------- REMOVE DOCUMENT (OPTIONAL) ----------

    if REMOVE_AT_END:

        remove_document(
            os.path.basename(DOC_PATH)
        )

    print("\n========== PIPELINE COMPLETED ==========")