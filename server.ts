import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize server-side Gemini API client
let ai: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Server initialized GoogleGenAI with API Key.");
  } else {
    console.warn("GEMINI_API_KEY is not configured or using placeholder.");
  }
} catch (e) {
  console.error("Failed to initialize GoogleGenAI:", e);
}

// API Proximity Radio transmission endpoint
app.post("/api/radio", async (req, res) => {
  const { userMessage, survivor, floorName, playerStats } = req.body;

  if (!ai) {
    // Fallback if API key is not configured or failed to load
    const fallbacks = [
      "*static hiss* ... Is anyone there? My battery is *crackle* low... help...",
      "Cooper?! Is that *shhh* you? Keep quiet... there is a Smiler in *kzzt* the corridor...",
      "I'm at a dead *crackle* end with concrete walls. I can hear scratching behind them!",
      "*coughing* ... Almond water is running *shhh* out... please tell me you have a map...",
    ];
    const reply = fallbacks[Math.floor(Math.random() * fallbacks.length)];
    return res.json({ text: reply });
  }

  try {
    const prompt = `
      You are roleplaying as ${survivor.name}, a lost or distressed squad survivor in the Backrooms.
      Current environment: ${floorName}.
      Your current mental/personality state: ${survivor.personality}.
      
      The dispatcher (player) has just transmitted this radio message to you: "${userMessage}".
      
      Here are the dispatcher's current vitals:
      - Health: ${playerStats.health}/100
      - Sanity: ${playerStats.sanity}/100
      - Equipped weapon: ${playerStats.weaponName}
      
      Write a highly immersive, atmospheric, and terrifying reply as ${survivor.name}.
      Keep the response short (1 to 3 sentences maximum) for scannability and gameplay tension.
      Use walkie-talkie and static sounds like *kzzt*, *shhh*, or *static hiss*.
      Reference the wallpaper, lighting, or the cold feeling of the Backrooms.
      You can mention nearby scratching, footsteps, or hums of fluorescent lights to build anxiety.
      Do NOT write long paragraphs. Do NOT use markdown bold/italic tags.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.95,
        maxOutputTokens: 120,
      },
    });

    const replyText = response.text || "*static hums... signal lost*";
    res.json({ text: replyText });
  } catch (err: any) {
    console.error("Gemini API call failed:", err);
    res.status(500).json({ error: "Failed to generate transmission", message: err.message });
  }
});

// Configure Vite middleware or production static folder
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production assets from dist/.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Backrooms Strategic Survival Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
