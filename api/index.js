const { app } = require("@azure/functions");
const { EmailClient } = require("@azure/communication-email");

const allowedOrigins = new Set(["https://mycocoon.nl", "https://www.mycocoon.nl"]);
const emailClient = new EmailClient(process.env.ACS_CONNECTION_STRING);

function corsHeaders(origin) {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function jsonResponse(status, body, origin) {
  return { status, headers: corsHeaders(origin), jsonBody: body };
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char]));
}

app.http("SubmitContact", {
  methods: ["POST", "OPTIONS"],
  authLevel: "anonymous",
  handler: async (request) => {
    const origin = request.headers.get("origin") || "";

    if (request.method === "OPTIONS") {
      return jsonResponse(204, {}, origin);
    }

    if (origin && !allowedOrigins.has(origin)) {
      return jsonResponse(403, { error: "Origin not allowed." }, origin);
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return jsonResponse(400, { error: "Ongeldige aanvraag." }, origin);
    }

    // Honeypot: browsers leave this field empty; bots commonly fill it.
    if (String(data.website || "").trim()) {
      return jsonResponse(200, { success: true }, origin);
    }

    const email = String(data.email || "").trim();
    const phone = String(data.phone || "").trim();
    const company = String(data.company || "").trim();
    const message = String(data.message || "").trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(422, { error: "Vul een geldig e-mailadres in." }, origin);
    }

    if (email.length > 254 || phone.length > 80 || company.length > 200 || message.length > 5000) {
      return jsonResponse(422, { error: "Een of meer velden zijn te lang." }, origin);
    }

    const plainText = [
      "Nieuwe demo-aanvraag via mycocoon.nl",
      "",
      `E-mail: ${email}`,
      `Telefoon: ${phone || "-"}`,
      `Bedrijfsnaam: ${company || "-"}`,
      "",
      "Bericht:",
      message || "-",
    ].join("\n");

    const html = `
      <h2>Nieuwe demo-aanvraag via mycocoon.nl</h2>
      <p><strong>E-mail:</strong> ${escapeHtml(email)}</p>
      <p><strong>Telefoon:</strong> ${escapeHtml(phone || "-")}</p>
      <p><strong>Bedrijfsnaam:</strong> ${escapeHtml(company || "-")}</p>
      <p><strong>Bericht:</strong><br>${escapeHtml(message || "-").replace(/\n/g, "<br>")}</p>
    `;

    try {
      const poller = await emailClient.beginSend({
        senderAddress: "noreply@mycocoon.nl",
        replyTo: [{ address: email }],
        content: {
          subject: `Nieuwe demo-aanvraag van ${company || email}`,
          plainText,
          html,
        },
        recipients: { to: [{ address: "info@mycocoon.nl" }] },
      });
      await poller.pollUntilDone();
      return jsonResponse(200, { success: true }, origin);
    } catch (error) {
      console.error("Contact email failed", error);
      return jsonResponse(500, { error: "Versturen mislukt. Probeer het later opnieuw." }, origin);
    }
  },
});
