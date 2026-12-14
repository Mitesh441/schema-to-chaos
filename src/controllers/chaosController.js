import pool from "../configs/db.js";
import { generateChaosScenarios } from "../services/geminiChaosService.js";
import { runConcurrentStressTest } from "../services/stressRunnerService.js";

export async function analyzeSystem(req, res) {
  try {
    const { projectName = "Untitled Project", sqlSchema, apiRoutes } = req.body;

    if (!sqlSchema || !apiRoutes) {
      return res.status(400).json({
        success: false,
        message: "Both sqlSchema and apiRoutes are required.",
      });
    }

    const report = await generateChaosScenarios(sqlSchema, apiRoutes);

    const [result] = await pool.execute(
      `INSERT INTO chaos_reports (project_name, sql_schema, api_routes, risk_score, vulnerabilities_json)
       VALUES (?, ?, ?, ?, ?)`,
      [
        projectName,
        sqlSchema,
        apiRoutes,
        report.riskScore,
        JSON.stringify(report.vulnerabilities),
      ]
    );

    res.status(201).json({
      success: true,
      reportId: result.insertId,
      report,
    });
  } catch (error) {
    console.error("Chaos Analysis Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function executeStressTest(req, res) {
  try {
    const { reportId, targetUrl, payload, concurrency } = req.body;

    if (!targetUrl) {
      return res.status(400).json({ success: false, message: "targetUrl is required." });
    }

    const telemetry = await runConcurrentStressTest({
      targetUrl,
      payload,
      concurrency,
    });

    if (reportId) {
      await pool.execute(
        `UPDATE chaos_reports SET stress_test_summary = ? WHERE id = ?`,
        [JSON.stringify(telemetry), reportId]
      );
    }

    res.status(200).json({ success: true, telemetry });
  } catch (error) {
    console.error("Stress Test Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getAllReports(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT id, project_name, risk_score, vulnerabilities_json, stress_test_summary, created_at
       FROM chaos_reports ORDER BY created_at DESC LIMIT 20`
    );
    res.status(200).json({ success: true, reports: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}