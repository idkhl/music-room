require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const playlistsRoutes = require('./routes/playlists');

const app = express();
app.use(cors());
app.use(express.json());

// 1. Déclaration de toutes les routes d'abord
app.use('/api/auth', authRoutes);
app.use('/api/playlists', playlistsRoutes);

// ROUTE PROXY POUR DEEZER
app.get('/api/search-music', async (req, res) => {
  const query = req.query.q;
  
  if (!query) {
    return res.status(400).json({ error: 'Recherche vide' });
  }

  try {
    const response = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Erreur proxy Deezer :", error);
    res.status(500).json({ error: "Erreur lors de la recherche" });
  }
});

// 2. Démarrage du serveur à la toute fin avec 0.0.0.0
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(` Serveur backend démarré sur http://${HOST}:${PORT}`);
});