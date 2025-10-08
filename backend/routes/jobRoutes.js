const express = require("express");
const router = express.Router();
const { extractJobJSON } = require("../services/jobService");

router.post("/extract", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text)
      return res.status(400).json({ error: "Missing job description text" });
    const jobJSON = await extractJobJSON(text);
    res.json(jobJSON);
  } catch (err) {
    console.error("Job extract error:", err.message || err);
    res.status(500).json({
      error: "Failed to parse job description",
      message: err.message,
      raw_output: err.rawOutput || null,
    });
  }
});

module.exports = router;
