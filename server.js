const express = require("express");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept"
  );
  next();
});

const PORT = process.env.PORT || 3000;

// Load FAQ file
const faqPath = path.join(__dirname, "faqs.json");

function loadFAQs() {
  try {
    const data = fs.readFileSync(faqPath, "utf8");
    return JSON.parse(data);
  } catch (error) {
    console.error("FAQ Load Error:", error.message);
    return [];
  }
}

// Home route
app.get("/", (req, res) => {
  res.send("WhatsApp FAQ Chatbot is running...");
});

// Meta webhook verification
app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = process.env.VERIFY_TOKEN;

  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified successfully");
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
});

// Find matching FAQ
function findFAQAnswer(message) {
  const faqs = loadFAQs();

  const userMessage = message
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, "");

  for (const faq of faqs) {
    const keywords = faq.keywords || [];

    for (const keyword of keywords) {
      if (userMessage.includes(keyword.toLowerCase())) {
        return faq.answer;
      }
    }

    if (
      faq.question &&
      userMessage.includes(
        faq.question
          .toLowerCase()
          .replace(/[^\w\s]/g, "")
      )
    ) {
      return faq.answer;
    }
  }

  return "Sorry, I couldn't understand your question. Please contact our team for assistance.";
}

// Send WhatsApp message
async function sendWhatsAppMessage(to, message) {
  try {
    const url = `https://graph.facebook.com/v23.0/${process.env.PHONE_NUMBER_ID}/messages`;

    const response = await axios.post(
      url,
      {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: to,
        type: "text",
        text: {
          preview_url: false,
          body: message,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
      }
    );

    console.log("WhatsApp reply sent:", response.data);
  } catch (error) {
    console.error(
      "WhatsApp Send Error:",
      error.response?.data || error.message
    );
  }
}

// Receive WhatsApp messages
app.post("/webhook", async (req, res) => {
  try {
    const body = req.body;

    console.log("Incoming webhook:");
    console.log(JSON.stringify(body, null, 2));

    if (body.object === "whatsapp_business_account") {
      const entry = body.entry?.[0];
      const change = entry?.changes?.[0];
      const value = change?.value;
      const message = value?.messages?.[0];

      if (message && message.type === "text") {
        const from = message.from;
        const text = message.text?.body;

        console.log("Message from:", from);
        console.log("Customer message:", text);

        if (text) {
          const reply = findFAQAnswer(text);

          console.log("FAQ Reply:", reply);

          await sendWhatsAppMessage(from, reply);
        }
      }
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error(
      "Webhook Error:",
      error.response?.data || error.message
    );

    return res.sendStatus(500);
  }
});

// Local FAQ testing
app.post("/test-faq", (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({
      error: "Message is required",
    });
  }

  const reply = findFAQAnswer(message);

  return res.json({
    message,
    reply,
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});