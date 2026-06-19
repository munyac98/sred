const Token = require("../models/Token");
const logger = require("./logger");

const BASE_URL = "https://api.airtable.com/v0";
const MAX_RETRIES = 3;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const backoff = (attempt) => Math.pow(2, attempt) * 100;

async function createAirtableClient(airtableUserId) {
  const tokenDoc = await Token.findOne({ airtableUserId });
  if (!tokenDoc) throw new Error(`No token found for user: ${airtableUserId}`);

  const log = logger.child({ airtableUserId });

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
