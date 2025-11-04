export async function fetchEmbedding(text) {
  const response = await fetch('http://localhost:5001/api/embedding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const data = await response.json();
  return data.embedding;
} 