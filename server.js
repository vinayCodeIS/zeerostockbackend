const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();
const PORT = process.env.PORT || 5000
const app = express();
app.use(cors());
app.use(express.json());

const db = new sqlite3.Database("./inventory.db");

// ---------------- TABLES ----------------
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER,
      product_name TEXT,
      quantity INTEGER,
      price REAL,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    )
  `);
});

// ---------------- GET SUPPLIERS ----------------
app.get("/suppliers", (req, res) => {
  db.all("SELECT * FROM suppliers", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ---------------- ADD SUPPLIER ----------------
app.post("/supplier", (req, res) => {
  const { name, city } = req.body;

  if (!name || !city) {
    return res.status(400).json({ message: "Name and city required" });
  }

  db.run(
    "INSERT INTO suppliers (name, city) VALUES (?, ?)",
    [name, city],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      res.json({ id: this.lastID, name, city });
    }
  );
});

// ---------------- ADD INVENTORY ----------------
app.post("/inventory", (req, res) => {
  const { supplier_id, product_name, quantity, price } = req.body;

  // VALIDATIONS
  if (!supplier_id) {
    return res.status(400).json({ message: "Supplier is required" });
  }

  if (!product_name) {
    return res.status(400).json({ message: "Product name required" });
  }

  if (quantity < 0) {
    return res.status(400).json({ message: "Quantity must be >= 0" });
  }

  if (price <= 0) {
    return res.status(400).json({ message: "Price must be > 0" });
  }

  // CHECK SUPPLIER EXISTS
  db.get(
    "SELECT * FROM suppliers WHERE id = ?",
    [supplier_id],
    (err, supplier) => {
      if (!supplier) {
        return res.status(400).json({ message: "Invalid supplier_id" });
      }

      db.run(
        `INSERT INTO inventory (supplier_id, product_name, quantity, price)
         VALUES (?, ?, ?, ?)`,
        [supplier_id, product_name, quantity, price],
        function (err) {
          if (err) return res.status(500).json({ error: err.message });

          res.json({
            id: this.lastID,
            supplier_id,
            product_name,
            quantity,
            price
          });
        }
      );
    }
  );
});

// ---------------- GET INVENTORY ----------------
app.get("/inventory", (req, res) => {
  db.all(
    `SELECT i.*, s.name as supplier_name
     FROM inventory i
     JOIN suppliers s ON i.supplier_id = s.id`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// ---------------- SUMMARY ----------------
app.get("/inventory-summary", (req, res) => {
  db.all(
    `SELECT 
        s.id,
        s.name,
        SUM(i.quantity * i.price) AS total_inventory_value
     FROM suppliers s
     JOIN inventory i ON s.id = i.supplier_id
     GROUP BY s.id, s.name
     ORDER BY total_inventory_value DESC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// ---------------- START ----------------
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});