const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;
const API_BASE = 'https://apipostman.onrender.com/api';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── PROXY MIDDLEWARE ─────────────────────────────────────────────────────────
app.all('/api/*', async (req, res) => {
  const targetPath = req.path.replace('/api', '');
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const targetUrl = `${API_BASE}${targetPath}${query}`;

  console.log(`[${req.method}] ${targetUrl}`);

  try {
    const options = {
      method: req.method,
      headers: { 'Content-Type': 'application/json' },
      timeout: 60000   // 60s — l'API Render peut être en veille
    };

    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
      options.body = JSON.stringify(req.body);
    }

    const response = await fetch(targetUrl, options);
    const contentType = response.headers.get('content-type') || '';
    const statusCode = response.status;

    console.log(`  → ${statusCode} ${contentType}`);

    let data;
    if (contentType.includes('application/json')) {
      data = await response.json();
      console.log(`  → réponse reçue (${Array.isArray(data) ? data.length + ' items' : JSON.stringify(data).slice(0,80)})`);
      res.status(statusCode).json(data);
    } else {
      const text = await response.text();
      console.log(`  → texte reçu: ${text.slice(0, 80)}`);
      res.status(statusCode).send(text);
    }
  } catch (err) {
    console.error(`  ✕ Erreur proxy: ${err.message}`);
    res.status(500).json({ error: 'Erreur proxy serveur', details: err.message });
  }
});

// ─── FALLBACK → index.html ────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('');
  console.log('  ██╗  ██╗ ██████╗ ███╗   ███╗ █████╗ ██╗  ██╗██╗  ██╗');
  console.log('  ╚██╗██╔╝██╔═══██╗████╗ ████║██╔══██╗╚██╗██╔╝╚██╗██╔╝');
  console.log('   ╚███╔╝ ██║   ██║██╔████╔██║███████║ ╚███╔╝  ╚███╔╝ ');
  console.log('   ██╔██╗ ██║   ██║██║╚██╔╝██║██╔══██║ ██╔██╗  ██╔██╗ ');
  console.log('  ██╔╝ ██╗╚██████╔╝██║ ╚═╝ ██║██║  ██║██╔╝ ██╗██╔╝ ██╗');
  console.log('  ╚═╝  ╚═╝ ╚═════╝ ╚═╝     ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝');
  console.log('');
  console.log(`  ✓ Serveur lancé sur → http://localhost:${PORT}`);
  console.log(`  ✓ Proxy API       → ${API_BASE}`);
  console.log('');
});
