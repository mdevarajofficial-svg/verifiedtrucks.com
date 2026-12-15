const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT) || 3000;

app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Block access to server/config internals
app.use((req, res, next) => {
  const forbidden = ['/server.js', '/package.json', '/package-lock.json', '/.env', '/.env.example'];
  if (forbidden.includes(req.path)) {
    return res.status(404).send('Not found');
  }
  next();
});

app.get('/firebase-config.json', (req, res) => {
  const configPath = path.join(ROOT_DIR, 'firebase-config.json');
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(raw);
    if (process.env.FIREBASE_API_KEY) {
      config.apiKey = process.env.FIREBASE_API_KEY;
    }
    res.json(config);
  } catch (err) {
    res.status(500).json({ error: 'Unable to load Firebase config' });
  }
});

// Mirror firebase.json rewrites
const REWRITES = {
  '/about': 'about.html',
  '/book-truck-online': 'book-truck-online.html',
  '/transporters': 'routes.html',
  '/transporters.html': 'routes.html',
  '/truck-types': 'truck-types.html',
  '/verify-truck': 'index.html',
  '/verify-truck.html': 'index.html',
  '/profile': 'profile.html',
  '/routes': 'routes.html',
  '/load-market': 'index.html',
  '/load-market.html': 'index.html',
  '/app': 'index.html',
  '/vip': 'index.html',
  '/vip.html': 'index.html',
};

Object.entries(REWRITES).forEach(([route, target]) => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(ROOT_DIR, target));
  });
});

app.use((req, res, next) => {
  if (req.path.endsWith('.apk')) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="Load-Market.apk"');
  }
  next();
});

app.use(express.static(ROOT_DIR, { dotfiles: 'ignore' }));

app.use((req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Verified Trucks server running on http://0.0.0.0:${PORT}`);
});
