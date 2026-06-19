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

  if (tokenDoc.expiresAt - Date.now() < TOKEN_EXPIRY_BUFFER_MS) {
    log.info({ airtableUserId }, "token expiring soon, refreshing");
    tokenDoc = await refreshToken(tokenDoc);
  }

  async function get(path, options = {}) {
    let lastError;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        log.info({ path, attempt }, "airtable request");

        const response = await fetch(`${BASE_URL}${path}`, {
          ...options,
          headers: {
            Authorization: `Bearer ${tokenDoc.accessToken}`,
            "Content-Type": "application/json",
            ...options.headers,
          },
        });

        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          const data = await response.json();
          throw new Error(data.error?.message || `Airtable error: ${response.status}`);
        }

        if (response.status === 429) {
          const retryAfter = response.headers.get("Retry-After");
          const delay = retryAfter ? parseInt(retryAfter) * 1000 : backoff(attempt);
          log.warn({ path, attempt, delay }, "rate limited");
          if (attempt < MAX_RETRIES) {
            await wait(delay);
            continue;
          }
        }

        if (response.status >= 500) {
          log.warn({ path, attempt, status: response.status }, "server error, retrying");
          if (attempt < MAX_RETRIES) {
            await wait(backoff(attempt));
            continue;
          }
        }

        return await response.json();
      } catch (err) {
        lastError = err;
        log.error({ path, attempt, err: err.message }, "request failed");
        if (attempt < MAX_RETRIES) await wait(backoff(attempt));
      }
    }

    throw lastError;
  }

  return { get };
}

module.exports = { createAirtableClient };
