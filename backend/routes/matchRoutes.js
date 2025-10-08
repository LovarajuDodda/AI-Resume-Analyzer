// backend/routes/matchRoutes.js

const express = require("express");
const router = express.Router();

// Import helper functions
const {
  computeSkillMatch,
  computeExperienceFit,
  computeFinalScore,
  computeTotalExperience,
} = require("../services/matchService");

const { extractJobJSON } = require("../services/jobService");

/**
 * POST /api/match
 * Main route to compare a parsed resume with a job description.
 * Input:
 *   { resumeJSON: {...}, jobText: "Job description text" }
 * Output:
 *   { matchedSkills, missingSkills, skillPercent, totalExperienceYears, experienceFit, finalScore }
 */
router.post("/", async (req, res) => {
  try {
    const { resumeJSON, jobText } = req.body;

    // 🧱 Validate inputs
    if (!resumeJSON || !jobText) {
      return res.status(400).json({
        error: "Missing required fields",
        message: "Please provide both resumeJSON and jobText",
      });
    }

    console.log("\n🧠 Starting resume–JD matching process...");
    console.log("🔹 Received resume with skills:", resumeJSON.skills || []);
    console.log("🔹 JD text length:", jobText.length);

    // 🧩 Step 1 — Parse the job description into structured JSON
    const jobJSON = await extractJobJSON(jobText);
    console.log("✅ Parsed job JSON:", jobJSON);

    // 🧩 Step 2 — Extract key data
    const resumeSkills = resumeJSON.skills || [];
    const jdSkills = jobJSON.required_skills || [];
    const minYears =
      jobJSON.minYears ||
      jobJSON.min_experience_years ||
      jobJSON.experience ||
      0;

    // 🧩 Step 3 — Compute total years of experience from resume
    const totalYears = computeTotalExperience(resumeJSON.experience || []);
    console.log(`📆 Total experience calculated: ${totalYears} years`);

    // 🧩 Step 4 — Compute skill match + experience fit
    const skillRes = computeSkillMatch(resumeSkills, jdSkills);
    const expFit = computeExperienceFit(totalYears, minYears);
    const finalScore = computeFinalScore(skillRes.skillPercent, expFit);

    console.log("🧮 Match summary:");
    console.log(`   Matched Skills: ${skillRes.matchedSkills}`);
    console.log(`   Missing Skills: ${skillRes.missingSkills}`);
    console.log(`   Skill Match %: ${skillRes.skillPercent}`);
    console.log(`   Experience Fit %: ${expFit}`);
    console.log(`   Final Score: ${finalScore}`);

    // 🧩 Step 5 — Return result
    return res.json({
      matchedSkills: skillRes.matchedSkills,
      missingSkills: skillRes.missingSkills,
      skillPercent: skillRes.skillPercent,
      totalExperienceYears: totalYears,
      experienceFit: expFit,
      finalScore,
    });
  } catch (err) {
    console.error("❌ Match route error:", err.message || err);
    return res.status(500).json({
      error: "Match computation failed",
      message: err.message,
      raw_output: err.rawOutput || null,
    });
  }
});

module.exports = router;
