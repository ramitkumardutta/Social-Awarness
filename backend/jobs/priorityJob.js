const cron = require('node-cron');
const { query } = require('../db');

const calculatePriority = (row) => {
  const severityValue = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 4,
  }[row.severity_claimed] || 2;

  const unresolvedHours = row.updated_at ? (Date.now() - new Date(row.updated_at).getTime()) / 3600000 : 0;
  return (
    0.35 * row.upvote_count +
    0.25 * severityValue +
    0.2 * (row.affected_population || 0) +
    0.1 * Math.min(unresolvedHours / 24, 10) +
    0.1 * (row.is_emergency ? 3 : 1)
  );
};

const refreshPriorityScores = async () => {
  try {
    const issues = await query('SELECT id, upvote_count, severity_claimed, affected_population, updated_at, is_emergency FROM issues');
    for (const issue of issues.rows) {
      const score = calculatePriority(issue);
      await query('UPDATE issues SET priority_score = $1 WHERE id = $2', [score, issue.id]);
    }
    console.log('✅ Priority scores refreshed');
  } catch (error) {
    console.error('Priority refresh failed', error);
  }
};

const startPriorityCron = () => {
  cron.schedule('0 */1 * * *', refreshPriorityScores);
};

module.exports = { startPriorityCron, refreshPriorityScores };
