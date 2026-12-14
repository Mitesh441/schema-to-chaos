import express from "express";
import {
  analyzeSystem,
  executeStressTest,
  getAllReports,
} from "../controllers/chaosController.js";

const router = express.Router();

router.post("/analyze", analyzeSystem);
router.post("/stress-test", executeStressTest);
router.get("/reports", getAllReports);

export default router;