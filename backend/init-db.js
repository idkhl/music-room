const db = require('./db');

const createTableQuery = `
  CREATE TABLE IF NOT EXISTS playlists (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      is_collaborative BOOLEAN,
      is_public BOOLEAN,
      restrict_editing BOOLEAN,
      tracks JSONB,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`;

async function initDB() {
  try {
    await db.query(createTableQuery);
    console.log("✅ Table 'playlists' recréée avec succès !");
  } catch (error) {
    console.error("❌ Erreur SQL :", error);
  } finally {
    process.exit();
  }
}

initDB();
