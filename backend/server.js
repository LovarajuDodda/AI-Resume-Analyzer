// backend/server.js
require("dotenv").config();
const express = require("express");
const multer = require("multer");
const fs = require("fs");
const fsPromises = require("fs").promises;
const path = require("path");
const pdf = require("pdf-parse");
const mammoth = require("mammoth");
const cors = require("cors");
const extractRoutes = require("./routes/extractRoutes");
const jobRoutes = require("./routes/jobRoutes");
const matchRoutes = require("./routes/matchRoutes");

const UPLOAD_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function generateUniqueFilename(req, file, callback) {
  const extension = path.extname(file.originalname);
  const randomNumber = Math.round(Math.random() * 1000000000);
  const timestamp = Date.now();
  const newFilename = timestamp + "-" + randomNumber + extension;
  callback(null, newFilename); //Pass the new file name back to the multer
}

const storage = multer.diskStorage({
  destination: function (req, file, callback) {
    callback(null, UPLOAD_DIR);
  },
  filename: generateUniqueFilename,
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: function (req, file, callback) {
    const allowedExtensions = [".pdf", ".docx"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      callback(null, true);
    } else {
      callback(new Error("Only .pdf and .docx files are allowed"));
    }
  },
});

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/extract", extractRoutes);

app.use("/api/job", jobRoutes);
app.use("/api/match", matchRoutes);

app.post("/api/upload", upload.single("resume"), async (req, res) => {
  if (!req.file)
    return res
      .status(400)
      .json({ error: 'No file uploaded (field name must be "resume")' });

  const filePath = req.file.path;
  const ext = path.extname(req.file.originalname).toLowerCase();

  try {
    let text = "";
    if (ext === ".pdf") {
      const data = await fsPromises.readFile(filePath);
      const parsed = await pdf(data);
      text = parsed.text || "";
    } else if (ext === ".docx") {
      const result = await mammoth.extractRawText({ path: filePath });
      text = result.value || "";
    } else {
      return res.status(400).json({ error: "Unsupported file type" });
    }

    // Normalize whitespace and trim
    text = text.replace(/\s+/g, " ").trim();

    // Quick debug info (optional)
    console.log(`Parsed ${req.file.originalname} -> ${text.length} characters`);

    res.json({ text });
  } catch (err) {
    console.error("Error parsing resume:", err);
    res.status(500).json({ error: "Failed to parse resume" });
  } finally {
    // Remove the temp file so uploads/ doesn't fill up. Comment out if you want to keep the file.
    fsPromises.unlink(filePath).catch(() => {});
  }
});
app.get("/ping", (req, res) => {
  res.send("pong");
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () =>
  console.log(`Upload parser listening on http://localhost:${PORT}`)
);
