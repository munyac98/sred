const Token = require("../models/Token");
const logger = require("./logger");

const BASE_URL = "https://api.airtable.com/v0";
const AIRTABLE_URL = "https://airtable.com";
const MAX_RETRIES = 3;
const TOKEN_EXPIRY_BUFFER_MS = 5 * 60 * 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const backoff = (attempt) => Math.pow(2, attempt) * 100;

async function refreshToken(tokenDoc) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: tokenDoc.refreshToken,
  });

  const headers = { "Content-Type": "application/x-www-form-urlencoded" };

  if (process.env.AIRTABLE_CLIENT_SECRET) {
    headers["Authorization"] =
      "Basic " +
      Buffer.from(
        `${process.env.AIRTABLE_CLIENT_ID}:${process.env.AIRTABLE_CLIENT_SECRET}`
      ).toString("base64");
  }

  const response = await fetch(`${AIRTABLE_URL}/oauth2/v1/token`, {
    method: "POST",
    headers,
    body,
  });

  const tokens = await response.json();

  if (!response.ok) throw new Error(tokens.error?.message || "Token refresh failed");

  return Token.findOneAndUpdate(
    { _id: tokenDoc._id },
    {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    },
    { returnDocument: "after" }
  );
}

async function createAirtableClient(airtableUserId) {
  let tokenDoc = await Token.findOne({ airtableUserId });
  if (!tokenDoc) throw new Error(`No token found for user: ${airtableUserId}`);

  const log = logger.child({ airtableUserId });

  async function ensureFreshToken() {
    if (tokenDoc.expiresAt - Date.now() < TOKEN_EXPIRY_BUFFER_MS) {
      log.info("token expiring soon, refreshing");
      tokenDoc = await refreshToken(tokenDoc);
    }
  }

  async function get(path, options = {}) {
    let lastError;
    let refreshed = false;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      let response;

      try {
        await ensureFreshToken();
        log.info({ path, attempt }, "airtable request");

        // SCIM lives outside /v0, so allow absolute URLs through unchanged
        const url = path.startsWith("http") ? path : `${BASE_URL}${path}`;
        response = await fetch(url, {
          ...options,
          headers: {
            Authorization: `Bearer ${tokenDoc.accessToken}`,
            "Content-Type": "application/json",
            ...options.headers,
          },
        });
      } catch (err) {
        lastError = err;
        log.error({ path, attempt, err: err.message }, "request failed");
        if (attempt < MAX_RETRIES) await wait(backoff(attempt));
        continue;
      }

      if (response.ok) {
        return await response.json();
      }

      if (response.status === 401 && !refreshed) {
        log.warn({ path }, "unauthorized, refreshing token");
        tokenDoc = await refreshToken(tokenDoc);
        refreshed = true;
        continue;
      }

      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        const body = await response.text().catch(() => "");
        let detail = body;
        try {
          const data = JSON.parse(body);
          detail = data.error?.message || data.detail || body;
        } catch {}
        log.error({ path, status: response.status, detail }, "airtable client error");
        throw new Error(`Airtable ${response.status} on ${path}: ${detail || "no body"}`);
      }

      const retryAfter = response.headers.get("Retry-After");
      const delay =
        response.status === 429 && retryAfter ? parseInt(retryAfter) * 1000 : backoff(attempt);

      lastError = new Error(`Airtable error: ${response.status}`);
      log.warn({ path, attempt, status: response.status, delay }, "retryable error");

      if (attempt < MAX_RETRIES) await wait(delay);
    }

    throw lastError || new Error(`Airtable request failed: ${path}`);
  }

  return { get };
}

module.exports = { createAirtableClient };
