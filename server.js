require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.MODEL || 'qwen2.5:3b';
const OLLAMA_URL = 'http://127.0.0.1:11434/api/chat';

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', provider: 'ollama', model: MODEL });
});

app.post('/api/chat', async (req, res) => {
  const { messages, system } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }
  try {
    const all = system ? [{ role: 'system', content: system }, ...messages] : messages;
    const r = await fetch(OLLAMA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: all,
        stream: false,
        options: { temperature: 0.4, num_predict: 700}
      })
    });
    const data = await r.json();
    if (!r.ok) return res.status(500).json({ error: data.error || 'Ollama error' });
    res.json({ reply: data.message.content });
  } catch (err) {
    res.status(500).json({ error: 'Cannot reach Ollama. Is it running?' });
  }
});

app.listen(PORT, () => {
  console.log(`Institute 360 API running at http://127.0.0.1:${PORT}`);
});