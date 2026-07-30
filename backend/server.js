require('dotenv').config();
const express = require('express');
const cors = require('cors');
const playlistsRoutes = require('./routes/playlists');

const app = express();
app.use(cors());
app.use(express.json());

const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(` Serveur backend démarré sur le port ${PORT}`);
});

// ROUTE PROXY POUR DEEZER
app.get('/api/search-music', async (req, res) => {
  const query = req.query.q;
  
  if (!query) {
    return res.status(400).json({ error: 'Recherche vide' });
  }

  try {
    // Le backend fait la requête à Deezer
    const response = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    
    // Le backend renvoie les données à ton front-end
    res.json(data);
  } catch (error) {
    console.error("Erreur proxy Deezer :", error);
    res.status(500).json({ error: "Erreur lors de la recherche" });
  }
});

app.use('/api/playlists', playlistsRoutes);