const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'ton_vrai_mot_de_passe_sql',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'music_room_db',
  port: process.env.DB_PORT || 5432,
});

module.exports = {
  query: (text, params) => pool.query(text, params),
};