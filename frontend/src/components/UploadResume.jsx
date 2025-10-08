// src/components/UploadResume.jsx
import React, { useState } from "react";
import { uploadResume, extractResume } from "../api";

export default function UploadResume({ onParsed }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (!file) return setMessage("Choose a PDF or DOCX resume first.");
    setLoading(true);
    setMessage("Uploading...");
    try {
      const { text } = await uploadResume(file);
      setMessage("Parsing resume via AI...");
      const resumeJSON = await extractResume(text);
      setMessage("Parsed successfully ✅");
      onParsed(resumeJSON);
    } catch (err) {
      console.error(err);
      setMessage("Error: " + (err.message || err.toString()));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card upload-card">
      <h3 className="card-title">Upload Resume</h3>
      <form onSubmit={handleSubmit} className="upload-form">
        <input
          type="file"
          accept=".pdf,.docx"
          onChange={(e) => {
            setFile(e.target.files?.[0] || null);
            setMessage("");
          }}
          className="file-input"
        />

        <div className="button-row">
          <button
            type="submit"
            className={`btn primary ${loading ? "disabled" : ""}`}
            disabled={loading}>
            {loading ? "Working..." : "Upload & Parse"}
          </button>

          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setFile(null);
              setMessage("");
            }}>
            Clear
          </button>
        </div>

        {message && <p className="muted">{message}</p>}
      </form>
    </div>
  );
}
