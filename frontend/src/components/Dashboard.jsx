import React, { useState } from "react";
import { matchResume } from "../api";

export default function Dashboard({ resumeJSON }) {
  const [jobText, setJobText] = useState("");
  const [matchResult, setMatchResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleMatch = async () => {
    if (!resumeJSON) return setError("Please upload and parse a resume first.");
    setError("");
    setLoading(true);
    try {
      const result = await matchResume(resumeJSON, jobText);
      setMatchResult(result);
    } catch (err) {
      setError(err.message || "Matching failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-card">
      <div className="job-input">
        <h3 className="card-title">Job Match Dashboard</h3>
        <textarea
          className="textarea"
          placeholder="Paste job description here..."
          value={jobText}
          onChange={(e) => setJobText(e.target.value)}
        />
        <button
          className={"btn success " + (loading ? "disabled" : "")}
          onClick={handleMatch}
          disabled={loading}>
          {loading ? "Matching…" : "Match Resume"}
        </button>
        {error && <p className="error">{error}</p>}
      </div>

      {matchResult && (
        <div className="match-output">
          <div className="score-row">
            <span className="label">Match Score</span>
            <span className="score">{matchResult.finalScore}%</span>
          </div>

          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${matchResult.finalScore}%` }}>
              <span className="progress-text">{matchResult.finalScore}%</span>
            </div>
          </div>

          <div className="tags-section">
            <strong>Matched Skills</strong>
            <div className="tags">
              {matchResult.matchedSkills.map((s) => (
                <span key={s} className="tag matched">
                  {s}
                </span>
              ))}
            </div>

            <strong>Missing Skills</strong>
            <div className="tags">
              {matchResult.missingSkills.length === 0 ? (
                <span className="muted">No missing required skills</span>
              ) : (
                matchResult.missingSkills.map((s) => (
                  <span key={s} className="tag missing">
                    {s}
                  </span>
                ))
              )}
            </div>

            <p className="muted">
              Experience: {matchResult.totalExperienceYears} yrs — Fit:{" "}
              {matchResult.experienceFit}%
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
