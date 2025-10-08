// backend/services/matchService.js

/**
 * Compute total years of experience based on start and end dates in the resume.
 * Each experience entry can have "start" and "end" (any format: YYYY or YYYY-MM).
 */
function computeTotalExperience(experiences = []) {
  let totalMonths = 0;

  for (const exp of experiences) {
    if (!exp.start) continue;
    const start = parseFlexibleDate(exp.start);
    const end = parseFlexibleDate(exp.end) || new Date();
    if (start && end && end > start) {
      const months = monthsBetween(start, end);
      totalMonths += months;
    }
  }

  const totalYears = totalMonths / 12;
  return Number(totalYears.toFixed(1)); // e.g., 3.2 years
}

/**
 * Helper: Parse date from flexible formats like "2020", "Jan 2021", "2021-06"
 */
function parseFlexibleDate(str) {
  if (!str) return null;
  const parsed = Date.parse(str);
  if (!isNaN(parsed)) return new Date(parsed);

  // try extracting year manually if string like "2018" or "June 2018"
  const year = str.match(/\d{4}/);
  if (year) return new Date(`${year[0]}-01-01`);

  return null;
}

/**
 * Helper: compute approximate months between two dates
 */
function monthsBetween(a, b) {
  return Math.abs((b - a) / (1000 * 60 * 60 * 24 * 30)); // rough 30-day months
}

/**
 * ✅ Compute skill match percentage and missing skills
 */
function computeSkillMatch(resumeSkills, jdSkills) {
  const resumeLower = (resumeSkills || []).map((s) => s.toLowerCase().trim());
  const jdLower = (jdSkills || []).map((s) => s.toLowerCase().trim());

  const matched = jdLower.filter((skill) => resumeLower.includes(skill));
  const missing = jdLower.filter((skill) => !resumeLower.includes(skill));

  const matchedCount = matched.length;
  const totalRequired = jdLower.length;
  const skillPercent =
    totalRequired === 0
      ? 100
      : Math.round((matchedCount / totalRequired) * 100);

  return { matchedSkills: matched, missingSkills: missing, skillPercent };
}

/**
 * ✅ Compute experience fit percentage
 */
function computeExperienceFit(totalYears, minYears) {
  if (!minYears || minYears <= 0) return 100;
  const fit = Math.min(totalYears / minYears, 1);
  return Math.round(fit * 100);
}

/**
 * ✅ Combine skill + experience for final score
 */
function computeFinalScore(skillPercent, expFit) {
  const final = skillPercent * 0.7 + expFit * 0.3;
  return Math.round(final);
}

module.exports = {
  computeSkillMatch,
  computeExperienceFit,
  computeFinalScore,
  computeTotalExperience,
};
