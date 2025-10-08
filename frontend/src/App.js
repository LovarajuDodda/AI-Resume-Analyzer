import React, { useState } from "react";
import UploadResume from "./components/UploadResume";
import Dashboard from "./components/Dashboard";
import "./styles.css";

function App() {
  const [resumeJSON, setResumeJSON] = useState(null);

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>AI Resume Analyzer</h1>
      </header>

      <main className="main-grid">
        <section className="upload-section">
          <UploadResume onParsed={(json) => setResumeJSON(json)} />
        </section>

        <section className="parsed-section">
          <div className="card">
            <h3 className="card-title">Parsed Resume (JSON)</h3>
            {resumeJSON ? (
              <pre className="json-box">
                {JSON.stringify(resumeJSON, null, 2)}
              </pre>
            ) : (
              <p className="muted">
                Upload a resume to see parsed output here.
              </p>
            )}
          </div>
        </section>
      </main>

      <section className="dashboard-section">
        <Dashboard resumeJSON={resumeJSON} />
      </section>

      <footer className="footer">
        <p>
          Designed & Developed by <strong>@Lovaraju Dodda</strong>
        </p>
      </footer>
    </div>
  );
}

export default App;
