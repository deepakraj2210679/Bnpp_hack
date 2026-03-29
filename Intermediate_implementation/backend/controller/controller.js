import db from '../index.js';
const AddEntities = (req, res) => {
  const db = req.db;

  const {
    entity_id,
    entity_name,
    sector,
    country,
    ownership_type,
    model_evaluation,
    model_confidence,
    rule_based_evaluation
  } = req.body;

  const sql = `
    INSERT INTO entities_final_1  
    (entity_id, entity_name, sector, country, ownership_type, model_evaluation, model_confidence, rule_based_evaluation)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const values = [
    entity_id,
    entity_name,
    sector,
    country,
    ownership_type,
    model_evaluation,
    model_confidence,
    rule_based_evaluation
  ];

  db.query(sql, values, (err, result) => {
    if (err) {
      console.error("Insert failed:", err);
      return res.status(500).json({ message: "Database insert error", error: err });
    }
    res.status(200).json({ message: "Record inserted successfully", insertedId: result.insertId });
  });
};

const GetEntities = (req, res) => {
  const db = req.db;

  const sql = `SELECT * FROM entities_final_1`;

  db.query(sql, (err, results) => {
    if (err) {
      console.error("Fetch failed:", err);
      return res.status(500).json({ message: "Database fetch error", error: err });
    }

    return res.status(200).json({ data: results });
  });
};

const Update = (req, res) => {
  // Get the database connection from the request object
  const db = req.db; 
  const { entity_id, score } = req.body;

  // Validate request
  if (!entity_id || score === undefined) {
    return res.status(400).json({ error: "Missing entity_id or score" });
  }

  // Use the correct table name 'entities_final_1'
  const query = "UPDATE entities_final_1 SET score = ? WHERE entity_id = ?";
  
  // Use 'db.query' instead of 'pool.query'
  db.query(query, [score, entity_id], (err, result) => {
    if (err) {
      console.error("Error updating score:", err);
      return res.status(500).json({ error: "Database update failed" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Entity not found" });
    }

    // Return success response
    res.json({ success: true, entity_id, score });
  });
};

export { AddEntities, GetEntities,Update };
