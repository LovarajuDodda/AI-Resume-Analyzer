// backend/services/jobService.js
require("dotenv").config();
const OpenAI = require("openai");
const { jsonrepair } = require("jsonrepair"); // npm install jsonrepair

const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

const cache = new Map();

const SYSTEM_PROMPT_JD = `
You are a job description parser.
Always respond ONLY with valid JSON.
Never include markdown or explanations.
Extract:
- Job role/title
- Minimum required experience (in years)
- Required skills list

Output in this exact JSON structure:
{
  "role": "",
  "minYears": 0,
  "required_skills": ["skill1","skill2","skill3"]
}
`;

async function extractJobJSON(text) {
  const key = text.trim().toLowerCase();
  if (cache.has(key)) {
    console.log("Using cached JD parse");
    return cache.get(key);
  }
  let resp;
  try {
    resp = await client.chat.completions.create({
      model: "meta-llama/llama-3-8b-instruct",
      temperature: 0,
      top_p: 1,

      messages: [
        { role: "system", content: SYSTEM_PROMPT_JD },
        { role: "user", content: `Job Description:\n${text}` },
      ],
      max_tokens: 500,
    });
  } catch (err) {
    throw new Error("OpenRouter API error: " + err.message);
  }

  const raw = resp.choices?.[0]?.message?.content || "";
  const first = raw.indexOf("{"),
    last = raw.lastIndexOf("}");
  if (first === -1 || last === -1) {
    const e = new Error("No JSON found in JD parser response");
    e.rawOutput = raw;
    throw e;
  }
  const jsonSnippet = raw.slice(first, last + 1);
  try {
    const parsed = JSON.parse(jsonSnippet);
    cache.set(key, parsed);
    return parsed;
  } catch (err) {
    try {
      const repaired = JSON.parse(jsonrepair(jsonSnippet));
      cache.set(key, repaired);
      return repaired;
    } catch (finalErr) {
      finalErr.rawOutput = raw;
      throw finalErr;
    }
  }
}

module.exports = { extractJobJSON };
