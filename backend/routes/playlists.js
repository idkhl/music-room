const express = require("express");
const router = express.Router();
const db = require("../db"); // On importe la connexion

// Route POST pour CRÉER une playlist
router.post('/', async (req, res) => {
  const { 
    playlistName, 
    isCollaborative, 
    isPublic, 
    restrictEditing, 
    tracks 
  } = req.body;
  
  try {
    const query = `
      INSERT INTO playlists (name, is_collaborative, is_public, restrict_editing, tracks)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    
    // On insère les données et on convertit le tableau de musiques en JSON
    const values = [
      playlistName, 
      isCollaborative, 
      isPublic, 
      restrictEditing, 
      JSON.stringify(tracks)
    ];
    
    const result = await db.query(query, values);
    
    // On renvoie la playlist fraîchement créée (avec son VRAI ID généré par PostgreSQL)
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Erreur lors de la création de la playlist :", error);
    res.status(500).json({ error: "Erreur lors de la sauvegarde" });
  }
});

// Route GET pour récupérer TOUTES les playlists
router.get('/', async (req, res) => {
  try {
    const query = `
      SELECT 
        id, 
        name, 
        is_collaborative AS "isCollaborative", 
        is_public AS "isPublic", 
        restrict_editing AS "restrictEditing" 
      FROM playlists 
      ORDER BY created_at DESC
    `;
    const result = await db.query(query);
    res.json(result.rows);
  } catch (error) {
    console.error("Erreur SQL :", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get('/:id', async (req, res) => {
  // On s'assure que c'est bien un entier
  const id = parseInt(req.params.id, 10);
  
  // La limite max d'un entier PostgreSQL (32 bits) est 2147483647
  if (isNaN(id) || id > 2147483647) {
    return res.status(404).json({ error: "Playlist introuvable (ID invalide)" });
  }
  
  try {
    const result = await db.query('SELECT * FROM playlists WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Playlist non trouvée" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Erreur SQL :", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

module.exports = router;
