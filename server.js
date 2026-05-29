const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const API_BASE = process.env.API_BASE || 'https://apipostman.onrender.com/api';

// CORS — restreint aux origines autorisées (configurable via ALLOWED_ORIGINS)
const allowedOrigins = (process.env.ALLOWED_ORIGINS || `http://localhost:${PORT}`)
  .split(',')
  .map(o => o.trim());

// ─── SÉCURITÉ ─────────────────────────────────────────────────────────────────
app.use(helmet({
  // CSP désactivée : le frontend utilise des handlers inline (onclick) et des
  // styles inline. Les autres protections helmet restent actives.
  contentSecurityPolicy: false
}));
app.use(cors({ origin: allowedOrigins }));

// Rate limiting — 100 requêtes / 15 min / IP sur les routes API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes, réessayez plus tard.' }
});
app.use('/api', apiLimiter);

app.use(express.json({ limit: '1mb' }));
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
    // On loggue le détail côté serveur, mais on ne l'expose pas au client.
    console.error(`  ✕ Erreur proxy: ${err.message}`);
    res.status(500).json({ error: 'Erreur proxy serveur' });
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
