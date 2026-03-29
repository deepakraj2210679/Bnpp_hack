import express from "express";
import mysql from "mysql";
import bodyparser from "body-parser";
import cors from "cors";
import route from "./routes/routes.js";

const app = express();

const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "root",
  database: "company_data",
  port: 3306,
});

db.getConnection((err, connection) => {
  if (err) {
    console.error("MySQL pool connection failed:", err);
  } else {
    console.log("MySQL pool connected successfully");
    connection.release();
  }
});

app.use((req, res, next) => {
  req.db = db;
  next();
});

app.use(bodyparser.json());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.send("Hello world ");
});

app.use("/", route);

app.listen(3000, () => {
  console.log("The application is running on port 3000");
});

export default db;