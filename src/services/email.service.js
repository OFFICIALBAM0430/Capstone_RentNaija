const config = require("../config/environment");

const sendPasswordResetEmail = async ({ email, firstName, resetUrl }) => {
  if (!config.email.brevoApiKey || !config.email.fromEmail) {
    throw new Error("Brevo email configuration is missing.");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": config.email.brevoApiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: config.email.fromName || "RentNaija",
        email: config.email.fromEmail,
      },
      to: [{ email, name: firstName || undefined }],
      subject: "Reset your RentNaija password",
      textContent: [
        `Hello ${firstName || "there"},`,
        "",
        "We received a request to reset your RentNaija password.",
        "Use the link below within 30 minutes:",
        resetUrl,
        "",
        "If you did not request this, you can ignore this email.",
      ].join("\n"),
      htmlContent: `<p>Hello ${escapeHtml(firstName || "there")},</p>
        <p>We received a request to reset your RentNaija password.</p>
        <p><a href="${escapeHtml(resetUrl)}">Reset your password</a></p>
        <p>This link expires in 30 minutes. If you did not request this, ignore this email.</p>`,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Brevo email request failed (${response.status}): ${details}`);
  }

  return response.json();
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

module.exports = { sendPasswordResetEmail };
