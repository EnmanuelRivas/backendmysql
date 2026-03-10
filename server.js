// server.js
const express = require("express");
const cors = require("cors");
const countryRoutes = require("./routes/countryRoutes");
const userRoutes = require("./routes/userRoutes");
const projectRoutes = require("./routes/projectRoutes");
const dotenv = require("dotenv");
const path = require("path");
dotenv.config();
const app = express();
const PORT = process.env.PORT || 5001;
// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
// Rutas
app.use("/api/countries", countryRoutes);
app.use("/api/users", userRoutes);
app.use("/api/projects", projectRoutes);
// Ruta de inicio
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
