from sentence_transformers import SentenceTransformer
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct

# Step 1: Load embedding model
model = SentenceTransformer("all-MiniLM-L6-v2")

# Step 2: Sample texts and their embeddings
texts = [
    "she cooked a delicious dinner",
    "the football match was exciting",
    "python is a programming language",
    "Institute 360 is an AI chat assistant",
]
vectors = model.encode(texts)
print("Vector Dimensions:", len(vectors[0]))

# Step 3: Connect to Qdrant (local storage in the qdrant_data folder)
client = QdrantClient(path="qdrant_data")

# Step 4: Create collection (delete old one if it exists)
collection_name = "my_embeddings"

if client.collection_exists(collection_name):
    client.delete_collection(collection_name)

client.create_collection(
    collection_name=collection_name,
    vectors_config=VectorParams(size=384, distance=Distance.COSINE),
)
print("\nCollection created successfully!")

# Step 5: Store all vectors in Qdrant
client.upsert(
    collection_name=collection_name,
    points=[
        PointStruct(id=i, vector=v.tolist(), payload={"text": t})
        for i, (t, v) in enumerate(zip(texts, vectors))
    ],
)
print("Stored", len(texts), "texts in Qdrant!")

# Step 6: Retrieve stored data
retrieved = client.retrieve(
    collection_name=collection_name,
    ids=[0],
    with_payload=True,
    with_vectors=True,
)

print("\nRetrieved Data:")
for point in retrieved:
    print("ID:", point.id)
    print("Text:", point.payload["text"])
    print("Vector Dimensions:", len(point.vector))

# Step 7: Create a query embedding
query = "coding language"
query_vector = model.encode(query)

# Step 8: Similarity search
search_result = client.query_points(
    collection_name=collection_name,
    query=query_vector.tolist(),
    limit=2,
    with_payload=True,
).points

print("\nSimilarity Search Results for:", query)
for point in search_result:
    print("Matched Text:", point.payload["text"])
    print("Similarity Score:", point.score)

print("\nPROJECT COMPLETED SUCCESSFULLY!")

# Step 9: Close Qdrant connection
client.close()