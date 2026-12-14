import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import chaosRoutes from "./src/routes/chaosRoutes.js";
import sandboxRoutes from "./src/routes/sandboxRoutes.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/chaos", chaosRoutes);
app.use("/api/sandbox", sandboxRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});