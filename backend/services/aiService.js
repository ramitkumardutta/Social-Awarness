const normalizeText = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
};

const getTextSimilarity = (a = '', b = '') => {
  const normalizedA = normalizeText(a);
  const normalizedB = normalizeText(b);

  if (!normalizedA || !normalizedB) return 0;
  const aWords = new Set(normalizedA.split(' '));
  const bWords = new Set(normalizedB.split(' '));
  const intersection = [...aWords].filter((word) => bWords.has(word));

  return intersection.length / Math.max(aWords.size, bWords.size, 1);
};

const calculateFinalSeverity = ({ userClaim = 0, communityVerification = 0, aiAnalysis = 0 }) => {
  const weighted = 0.5 * userClaim + 0.3 * communityVerification + 0.2 * aiAnalysis;
  return Math.min(5, Math.max(0, weighted));
};

const calculatePriorityScore = ({ upvotes = 0, severity = 1, affectedPopulation = 0, unresolvedHours = 0, riskFactor = 1 }) => {
  const score =
    0.35 * upvotes +
    0.25 * severity +
    0.2 * affectedPopulation +
    0.1 * Math.min(unresolvedHours / 24, 10) +
    0.1 * riskFactor;
  return Math.max(0, score);
};

const isDuplicateCandidate = ({ categoryA, categoryB, titleA, titleB, descriptionA, descriptionB, distanceMeters }) => {
  if (!categoryA || !categoryB) return false;
  if (categoryA !== categoryB) return false;
  if (distanceMeters > 100) return false;

  const titleSimilarity = getTextSimilarity(titleA, titleB);
  const descriptionSimilarity = getTextSimilarity(descriptionA, descriptionB);

  return titleSimilarity >= 0.55 || descriptionSimilarity >= 0.55;
};

module.exports = {
  normalizeText,
  getTextSimilarity,
  calculateFinalSeverity,
  calculatePriorityScore,
  isDuplicateCandidate,
};
