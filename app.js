import express from "express";
import { config } from "dotenv";
import cors from "cors";
import home from "./routes/home.js";
import gettrain from "./routes/getTrains.js";
import path from "path";
import { fileURLToPath } from "url";
import { exec } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

config();

const PORT = process.env.PORT || 3000;
const app = express();

app.use(cors()); // Allow any local project to call this API
app.use(express.static(path.join(__dirname, 'frontend')));

app.use("/api/home", home);
app.use("/trains", gettrain);

app.listen(PORT, () => {
  console.log(`🚆 Server running → http://localhost:${PORT}`);

  // Auto-open browser on server start (works on Windows, Mac, Linux)
  const url = `http://localhost:${PORT}`;
  const cmd =
    process.platform === "win32"  ? `start ${url}` :
    process.platform === "darwin" ? `open ${url}`  :
                                    `xdg-open ${url}`;
  exec(cmd);
});
