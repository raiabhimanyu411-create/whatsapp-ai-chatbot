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

// =====================================================
// HOME ROUTE
// =====================================================
app.get("/", (req, res) => {
  res.send("WhatsApp FAQ Chatbot is running...");
});

// =====================================================
// PRIVACY POLICY ROUTE
// =====================================================
app.get("/privacy", (req, res) => {
  res.setHeader("Content-Type", "text/html");

  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />

      <title>Privacy Policy - Premium Villa FAQ Bot</title>

      <style>
        * {
          box-sizing: border-box;
        }

        body {
          font-family: Arial, Helvetica, sans-serif;
          background: #f7f7f7;
          color: #222;
          margin: 0;
          padding: 0;
        }

        .container {
          max-width: 900px;
          margin: 40px auto;
          background: #ffffff;
          padding: 40px;
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }

        h1 {
          margin-top: 0;
          font-size: 34px;
        }

        h2 {
          margin-top: 30px;
          font-size: 22px;
        }

        p {
          font-size: 16px;
          line-height: 1.7;
        }

        .updated {
          margin-top: 40px;
          color: #666;
          font-size: 14px;
        }

        @media (max-width: 600px) {
          .container {
            margin: 0;
            border-radius: 0;
            padding: 25px 20px;
          }

          h1 {
            font-size: 28px;
          }
        }
      </style>
    </head>

    <body>

      <div class="container">

        <h1>Privacy Policy</h1>

        <p>
          This Privacy Policy explains how Premium Villa in Coimbatore uses
          the Premium Villa FAQ Bot on WhatsApp to respond to customer
          enquiries and provide customer support.
        </p>

        <h2>Information We Receive</h2>

        <p>
          When you communicate with Premium Villa in Coimbatore through
          WhatsApp, we may receive information associated with your WhatsApp
          account, including your phone number, profile information made
          available through WhatsApp, and the messages you send to us.
        </p>

        <h2>How We Use Your Information</h2>

        <p>
          Information received through WhatsApp may be used to respond to
          enquiries, provide information about villa services, answer
          frequently asked questions, assist with booking-related questions,
          and provide customer support.
        </p>

        <h2>Automated Responses</h2>

        <p>
          Premium Villa in Coimbatore may use an automated FAQ chatbot to
          provide responses to common customer questions. Messages may be
          processed automatically in order to determine an appropriate
          response.
        </p>

        <h2>WhatsApp Business Platform</h2>

        <p>
          Our chatbot uses the Meta WhatsApp Business Platform. Information
          exchanged through WhatsApp may therefore be processed by Meta in
          accordance with Meta and WhatsApp's applicable terms and privacy
          policies.
        </p>

        <h2>Data Sharing</h2>

        <p>
          Premium Villa in Coimbatore does not sell or rent customer personal
          information. Information may be processed by technology service
          providers only when necessary to operate the WhatsApp chatbot,
          provide customer support, maintain the service, or comply with
          applicable legal requirements.
        </p>

        <h2>Data Retention</h2>

        <p>
          Customer information is retained only for as long as reasonably
          necessary to provide customer support, respond to enquiries,
          maintain booking-related communications, or meet legitimate
          business and legal requirements.
        </p>

        <h2>Data Security</h2>

        <p>
          Reasonable technical and organisational measures are used to
          protect information processed through the chatbot. However, no
          internet-based communication system can guarantee absolute
          security.
        </p>

        <h2>Data Deletion</h2>

        <p>
          Customers may request deletion of their conversation data or
          personal information by contacting Premium Villa in Coimbatore
          through the official WhatsApp Business account and requesting data
          deletion.
        </p>

        <h2>Your Choices</h2>

        <p>
          You may stop interacting with the chatbot at any time. You may also
          contact Premium Villa in Coimbatore directly if you prefer
          assistance from the business rather than an automated response.
        </p>

        <h2>Changes to This Privacy Policy</h2>

        <p>
          This Privacy Policy may be updated from time to time to reflect
          changes in our services, technology, or applicable requirements.
          The latest version will be available on this page.
        </p>

        <h2>Contact</h2>

        <p>
          For questions regarding this Privacy Policy, customer information,
          or data deletion requests, please contact Premium Villa in
          Coimbatore through its official WhatsApp Business account.
        </p>

        <p class="updated">
          Last updated: July 2026
        </p>

      </div>

    </body>
    </html>
  `);
});

// =====================================================
// META WEBHOOK VERIFICATION
// =====================================================
app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = process.env.VERIFY_TOKEN;

  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  console.log("Webhook verification request received");

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified successfully");

    return res.status(200).send(challenge);
  }

  console.log("Webhook verification failed");

  return res.sendStatus(403);
});

// =====================================================
// FIND MATCHING FAQ
// =====================================================
function normalizeText(value) {
  return String(value || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(message, phrase) {
  if (!message || !phrase) {
    return false;
  }

  // Padding with spaces makes this a whole-word/whole-phrase match. For
  // example, "open" matches "are you open" but not "reopen".
  return ` ${message} `.includes(` ${phrase} `);
}

function getKeywordMatchScore(message, keyword) {
  if (!message || !keyword) {
    return 0;
  }

  const keywordWords = keyword.split(" ");
  const specificity = keywordWords.length * 10 + keyword.length;

  if (message === keyword) {
    return 600 + specificity;
  }

  if (containsPhrase(message, keyword)) {
    return (keywordWords.length > 1 ? 500 : 300) + specificity;
  }

  // Also match a phrase when its words are separated or written in another
  // order, e.g. "payment ka number" for the keyword "payment number".
  const messageWords = new Set(message.split(" "));

  if (
    keywordWords.length > 1 &&
    keywordWords.every((word) => messageWords.has(word))
  ) {
    // A multi-word meaning is more specific than a broad single word. This
    // lets "food price mein included" beat the generic keyword "price".
    return 400 + specificity;
  }

  return 0;
}

function findFAQAnswer(message) {
  const faqs = loadFAQs();

  const userMessage = normalizeText(message);
  let bestMatch = null;

  for (const faq of faqs) {
    let score = 0;
    const question = normalizeText(faq.question);

    if (userMessage === question) {
      score = 1000;
    } else if (containsPhrase(userMessage, question)) {
      score = 500;
    }

    for (const keyword of faq.keywords || []) {
      const normalizedKeyword = normalizeText(keyword);
      const keywordScore = getKeywordMatchScore(
        userMessage,
        normalizedKeyword
      );

      score = Math.max(score, keywordScore);
    }

    if (score > 0) {
      score += Number(faq.priority) || 0;
    }

    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { answer: faq.answer, score };
    }
  }

  if (bestMatch) {
    return bestMatch.answer;
  }

  return "Sorry, I couldn't understand your question. Please contact our team for assistance.";
}

// =====================================================
// SEND WHATSAPP MESSAGE
// =====================================================
async function sendWhatsAppMessage(to, message) {
  try {
    const phoneNumberId = process.env.PHONE_NUMBER_ID;
    const whatsappToken = process.env.WHATSAPP_TOKEN;

    if (!phoneNumberId) {
      console.error("PHONE_NUMBER_ID is missing");
      return;
    }

    if (!whatsappToken) {
      console.error("WHATSAPP_TOKEN is missing");
      return;
    }

    const url = `https://graph.facebook.com/v23.0/${phoneNumberId}/messages`;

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
          Authorization: `Bearer ${whatsappToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    console.log(
      "WhatsApp reply sent successfully:",
      JSON.stringify(response.data)
    );
  } catch (error) {
    console.error(
      "WhatsApp Send Error:",
      JSON.stringify(error.response?.data || error.message)
    );
  }
}

// =====================================================
// RECEIVE WHATSAPP MESSAGES
// =====================================================
app.post("/webhook", async (req, res) => {
  try {
    const body = req.body;

    console.log("Incoming webhook:");
    console.log(JSON.stringify(body, null, 2));

    // Immediately acknowledge webhook
    res.sendStatus(200);

    if (body.object !== "whatsapp_business_account") {
      return;
    }

    const entries = body.entry || [];

    for (const entry of entries) {
      const changes = entry.changes || [];

      for (const change of changes) {
        const value = change.value;

        if (!value) {
          continue;
        }

        const messages = value.messages || [];

        for (const message of messages) {
          if (message.type !== "text") {
            console.log(
              `Ignoring non-text message type: ${message.type}`
            );

            continue;
          }

          const from = message.from;
          const text = message.text?.body;

          console.log("Message from:", from);
          console.log("Customer message:", text);

          if (!from || !text) {
            continue;
          }

          const reply = findFAQAnswer(text);

          console.log("FAQ Reply:", reply);

          await sendWhatsAppMessage(from, reply);
        }
      }
    }
  } catch (error) {
    console.error(
      "Webhook Error:",
      error.response?.data || error.message
    );

    if (!res.headersSent) {
      return res.sendStatus(500);
    }
  }
});

// =====================================================
// LOCAL FAQ TESTING
// =====================================================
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

// =====================================================
// START SERVER
// =====================================================
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log("WhatsApp FAQ Chatbot started successfully");
});
