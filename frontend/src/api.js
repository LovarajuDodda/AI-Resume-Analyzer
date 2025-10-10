const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:3001";

export async function uploadResume(file) {
  const form = new FormData();
  form.append("resume", file);
  const r = await fetch(`${API_BASE}/api/upload`, {
    method: "POST",
    body: form,
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => null);
    throw new Error(txt || `Upload failed: ${r.status}`);
  }
  return r.json(); // { text }
}

export async function extractResume(text) {
  const r = await fetch(`${API_BASE}/api/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => null);
    throw new Error(err?.message || `Extract failed: ${r.status}`);
  }
  return r.json(); // resumeJSON
}

export async function matchResume(resumeJSON, jobText) {
  const r = await fetch(`${API_BASE}/api/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resumeJSON, jobText }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => null);
    throw new Error(err?.message || `Match failed: ${r.status}`);
  }
  return r.json(); // match result
}
