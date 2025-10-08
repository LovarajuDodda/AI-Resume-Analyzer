// backend/services/openRouterService.js
require("dotenv").config();
const OpenAI = require("openai");
const { jsonrepair } = require("jsonrepair"); // npm i jsonrepair

const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

// Stronger system prompt: explicit rules and two short examples
const SYSTEM_PROMPT = `
You are a resume-parsing assistant. FOLLOW THESE RULES STRICTLY:

1) OUTPUT: Return ONLY valid JSON (no explanation, no code fences).
2) SCHEMA: The JSON must have exactly these keys:
{
  "contact": { "name": "", "email": "", "phone": "" },
  "skills": ["skill1","skill2",...],
  "experience": [
    {"company":"", "role":"", "start":"", "end":"", "bullets":["..."]}
  ],
  "education": [
    {"institution":"", "degree":"", "start":"", "end":""}
  ],
  "projects": [
    {"title":"", "description":"", "tech":["..."]}
  ]
}
3) DO NOT invent or guess experience entries from education. If the resume has NO work experience section or no evidence of company/role, set "experience": [].
4) If a block clearly indicates a school, degree, university, college, institute, diploma, GPA etc., put it under "education".
5) If a block clearly looks like a project (contains words like "project", "implemented", "github", "deployed", "demo", "built", "designed"), put it under "projects".
6) Dates: keep them as provided (e.g., "Jul 2021", "2020", "2020-2022", "Present").
7) If unsure about a field, leave it empty or an empty array — do not move it to another section.
8) Return empty arrays for missing sections.

EXAMPLES (these are exact expected outputs for similar inputs):

Example A (resume contains only education):
Input text:
"Education:
B.Tech in ECE, Rajamahendri Institute of Engineering and Technology, 2022-2025.
"
Output JSON:
{
 "contact": {"name":"","email":"","phone":""},
 "skills": [],
 "experience": [],
 "education": [
   {"institution":"Rajamahendri Institute of Engineering and Technology", "degree":"B.Tech in ECE", "start":"2022", "end":"2025"}
 ],
 "projects": []
}

Example B (resume contains work experience):
Input text:
"Experience:
ACME Corp — Backend Developer (2020-2023)
- Built REST APIs with Node.js
"
Output JSON:
{
 "contact": {"name":"","email":"","phone":""},
 "skills": ["Node.js"],
 "experience": [
   {"company":"ACME Corp", "role":"Backend Developer", "start":"2020", "end":"2023", "bullets":["Built REST APIs with Node.js"]}
 ],
 "education": [],
 "projects": []
}

Now parse the user resume text into that JSON exactly.
`;

function looksLikeEducationText(text) {
  if (!text) return false;
  const t = text.toLowerCase();
  const eduKeywords = [
    "b.tech",
    "bachelor",
    "master",
    "m.tech",
    "m.sc",
    "msc",
    "phd",
    "ph.d",
    "university",
    "institute",
    "college",
    "school",
    "degree",
    "diploma",
    "gpa",
    "cgpa",
  ];
  return eduKeywords.some((k) => t.includes(k));
}

function looksLikeProjectText(text) {
  if (!text) return false;
  const t = text.toLowerCase();
  const projKeywords = [
    "project",
    "github",
    "implemented",
    "developed",
    "built",
    "designed",
    "deployed",
    "demo",
    "repository",
  ];
  return projKeywords.some((k) => t.includes(k));
}

function normalizeSkill(s) {
  return String(s || "").trim();
}

function normalizeSkillsArray(arr) {
  if (!Array.isArray(arr)) return [];
  const set = new Set();
  arr.forEach((s) => {
    const n = normalizeSkill(s).toLowerCase();
    if (n) set.add(n);
  });
  return Array.from(set);
}

/**
 * Post-process parsed JSON:
 * - Move mistaken education-like entries found in experience -> education
 * - Move project-like entries found in experience -> projects
 * - Normalize skill casing
 */
function postProcessParsed(parsed, originalText) {
  // ensure arrays exist
  parsed.skills = parsed.skills || [];
  parsed.experience = parsed.experience || [];
  parsed.education = parsed.education || [];
  parsed.projects = parsed.projects || [];

  const newExperience = [];
  const movedToEducation = [];
  const movedToProjects = [];

  for (const entry of parsed.experience) {
    // combine likely fields for text analysis
    const combined = `${entry.company || ""} ${entry.role || ""} ${(
      entry.bullets || []
    ).join(" ")} ${entry.start || ""} ${entry.end || ""}`.trim();

    // If it clearly looks like education, move it:
    if (looksLikeEducationText(combined)) {
      // try to map to education shape
      const edu = {
        institution: entry.company || entry.role || "",
        degree:
          entry.role && looksLikeEducationText(entry.role) ? entry.role : "",
        start: entry.start || "",
        end: entry.end || "",
      };
      parsed.education.push(edu);
      movedToEducation.push(entry);
      continue;
    }

    // If it looks like a project, move it:
    if (looksLikeProjectText(combined)) {
      const project = {
        title:
          entry.role ||
          entry.company ||
          (entry.bullets && entry.bullets[0]) ||
          "",
        description: (entry.bullets || []).join(" "),
        tech: [],
      };
      parsed.projects.push(project);
      movedToProjects.push(entry);
      continue;
    }

    // otherwise keep as experience
    newExperience.push(entry);
  }

  parsed.experience = newExperience;

  // Also, sometimes education entries are wrongly put in projects or vice versa. sanitize:
  const remainingProjects = [];
  for (const p of parsed.projects) {
    const combined = `${p.title || ""} ${p.description || ""}`.trim();
    if (looksLikeEducationText(combined)) {
      // nudge into education
      parsed.education.push({
        institution: p.title || "",
        degree: p.description || "",
        start: "",
        end: "",
      });
    } else {
      remainingProjects.push(p);
    }
  }
  parsed.projects = remainingProjects;

  // Normalize skills: unify casing and remove duplicates
  parsed.skills = normalizeSkillsArray(parsed.skills);

  // final safety: ensure experience only contains objects with a company or role; otherwise drop or move
  const finalExperience = [];
  for (const e of parsed.experience) {
    const combined = `${e.company || ""} ${e.role || ""} ${(
      e.bullets || []
    ).join(" ")}`.trim();
    if (!combined) {
      // empty junk — skip
      continue;
    }

    // if the experience entry has no company/role but contains degree-like words, move to education
    if (!e.company && !e.role && looksLikeEducationText(combined)) {
      parsed.education.push({
        institution: e.company || "",
        degree: e.role || combined,
        start: e.start || "",
        end: e.end || "",
      });
      continue;
    }
    finalExperience.push(e);
  }
  parsed.experience = finalExperience;

  // last step: ensure arrays are present and non-null
  parsed.skills = parsed.skills || [];
  parsed.experience = parsed.experience || [];
  parsed.education = parsed.education || [];
  parsed.projects = parsed.projects || [];

  return parsed;
}

async function extractResumeJSON(text) {
  let resp;
  try {
    resp = await client.chat.completions.create({
      model: "meta-llama/llama-3-8b-instruct",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Resume text:\n${text}` },
      ],
      max_tokens: 900,
    });
  } catch (apiErr) {
    console.error("OpenRouter API request failed:", apiErr);
    throw new Error(
      "OpenRouter API error: " + (apiErr.message || apiErr.toString())
    );
  }

  const raw = resp.choices?.[0]?.message?.content || "";

  if (!raw.trim()) {
    console.error(
      "Empty response from OpenRouter:",
      JSON.stringify(resp, null, 2)
    );
    const err = new Error("Model returned empty response");
    err.rawOutput = JSON.stringify(resp, null, 2);
    throw err;
  }

  // Extract JSON substring
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first === -1 || last === -1) {
    const err = new Error("No JSON found in response");
    err.rawOutput = raw;
    throw err;
  }

  const jsonSnippet = raw.slice(first, last + 1);

  let parsed;
  try {
    parsed = JSON.parse(jsonSnippet);
  } catch (err) {
    // try to repair minor JSON issues
    try {
      parsed = JSON.parse(jsonrepair(jsonSnippet));
    } catch (finalErr) {
      finalErr.rawOutput = raw;
      throw finalErr;
    }
  }

  // Post-process to correct misclassified entries
  const cleaned = postProcessParsed(parsed, text);
  return cleaned;
}

module.exports = { extractResumeJSON };
