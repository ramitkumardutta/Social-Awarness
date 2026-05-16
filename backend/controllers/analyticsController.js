const { query } = require('../db');

const heatmapHandler = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, latitude, longitude, category, priority_score, status, created_at FROM issues WHERE latitude IS NOT NULL AND longitude IS NOT NULL ORDER BY priority_score DESC LIMIT 500`
    );
    res.json({ success: true, points: result.rows });
  } catch (error) {
    next(error);
  }
};

const trendsHandler = async (req, res, next) => {
  try {
    const categories = await query(
      `SELECT category, COUNT(*) AS count FROM issues GROUP BY category ORDER BY count DESC`
    );
    const statuses = await query(
      `SELECT status, COUNT(*) AS count FROM issues GROUP BY status ORDER BY count DESC`
    );
    res.json({ success: true, categories: categories.rows, statuses: statuses.rows });
  } catch (error) {
    next(error);
  }
};

const corruptionRiskHandler = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT
         c.id AS contractor_id,
         c.company_name,
         c.reliability_score,
         COUNT(w.id) AS total_jobs,
         SUM(COALESCE(w.actual_cost, 0)) AS total_cost,
         SUM(CASE WHEN w.status IN ('failed','disputed') THEN 1 ELSE 0 END) AS failed_jobs,
         AVG(CASE WHEN w.completed_at IS NOT NULL THEN EXTRACT(EPOCH FROM w.completed_at - w.assigned_at) / 86400 ELSE NULL END) AS avg_days,
         (SUM(CASE WHEN w.status IN ('failed','disputed') THEN 1 ELSE 0 END) * SUM(COALESCE(w.actual_cost, 0))) /
           (GREATEST(AVG(CASE WHEN w.completed_at IS NOT NULL THEN EXTRACT(EPOCH FROM w.completed_at - w.assigned_at) / 86400 ELSE 0 END), 1))
           AS risk_score
       FROM contractors c
       LEFT JOIN work_orders w ON w.contractor_id = c.id
       GROUP BY c.id, c.company_name, c.reliability_score
       ORDER BY risk_score DESC NULLS LAST
       LIMIT 30`
    );

    res.json({ success: true, contractors: result.rows });
  } catch (error) {
    next(error);
  }
};

module.exports = { heatmapHandler, trendsHandler, corruptionRiskHandler };
