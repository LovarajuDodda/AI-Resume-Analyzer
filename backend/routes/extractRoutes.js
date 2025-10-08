const express = require("express");
const router = express.Router();
const { extractResumeJSON } = require("../services/openRouterService");

router.post("/", async (req, res) => {
  try {
    const { text } = req.body;
    const json = await extractResumeJSON(text);
    res.json(json);
  } catch (err) {
    console.error("Resume parsing error:", err.message);

    // 👇 fallback: return raw output instead of only error
    res.status(200).json({
      error: "JSON parse failed",
      message: err.message,
      raw_output: err.rawOutput || "No raw output captured",
    });
  }
});

module.exports = router;
