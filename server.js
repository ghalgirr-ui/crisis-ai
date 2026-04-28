const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
require("dotenv").config();
const axios = require("axios");

const app = express();
app.use(cors());
app.use(express.json());

// 🔌 Create HTTP server + Socket.io
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

io.on("connection", (socket) => {
  console.log("🔌 User connected");
});

// 🧠 Smart fallback
function localAnalysis(message) {
  const text = message.toLowerCase();

  if (text.includes("fire") || text.includes("explosion")) {
    return `Severity: HIGH
Action: Evacuate immediately and contact fire department
Priority Score: 9`;
  }

  if (text.includes("earthquake") || text.includes("collapse")) {
    return `Severity: HIGH
Action: Move to safe open area and alert rescue teams
Priority Score: 10`;
  }

  if (text.includes("injury") || text.includes("accident") || text.includes("hurt")) {
    return `Severity: MEDIUM
Action: Provide first aid and seek medical help
Priority Score: 6`;
  }

  if (text.includes("help")) {
    return `Severity: MEDIUM
Action: Try to gather more details and respond quickly
Priority Score: 5`;
  }

  return `Severity: MEDIUM
Action: Analyze situation and respond accordingly
Priority Score: 5`;
}

// 🚨 MAIN API
app.post("/analyze", async (req, res) => {
  const { message } = req.body;

  async function callGemini() {
    return axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [
          {
            parts: [
              {
                text: `You are an emergency response AI.

Analyze this message and respond STRICTLY in this format:

Severity: LOW / MEDIUM / HIGH
Action: what should be done
Priority Score: (1-10)

Message: ${message}`
              }
            ]
          }
        ]
      }
    );
  }

  try {
    let response;

    // 🔁 Retry logic
    try {
      response = await callGemini();
    } catch (err) {
      console.log("Retrying Gemini...");
      response = await callGemini();
    }

    const result =
      response.data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!result) throw new Error("Empty AI response");

    const responseData = {
      message,
      result,
      source: "AI"
    };

    // 🔥 REAL-TIME EMIT
    io.emit("new_alert", responseData);

    res.json(responseData);

  } catch (err) {
    console.log("⚠️ AI failed, using fallback");

    const fallback = localAnalysis(message);

    const responseData = {
      message,
      result: fallback,
      source: "Fallback AI"
    };

    // 🔥 REAL-TIME EMIT (fallback also)
    io.emit("new_alert", responseData);

    res.json(responseData);
  }
});

// 🚀 START SERVER (IMPORTANT CHANGE)
server.listen(5000, () => {
  console.log("🚀 Server with Socket.io running on port 5000");
});