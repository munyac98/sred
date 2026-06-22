const { randomBytes, createHash } = require("crypto");
const { Router } = require("express");
const Token = require("../models/Token");
const { getAuthCookie } = require("../lib/getAuthCookie");

const router = Router();

const CLIENT_ID = process.env.AIRTABLE_CLIENT_ID;
const CLIENT_SECRET = process.env.AIRTABLE_CLIENT_SECRET;
const REDIRECT_URI = process.env.AIRTABLE_REDIRECT_URI;
const SCOPE =
  process.env.AIRTABLE_SCOPE || "data.records:read data.records:write";
const AIRTABLE_URL = "https://airtable.com";

const authorizationCache = {};

function generatePKCE() {
  const verifier = randomBytes(96).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

// Step 1: redirect user to Airtable's authorization page
router.get("/airtable", (req, res) => {
  const state = randomBytes(16).toString("hex");
  const { verifier, challenge } = generatePKCE();

  authorizationCache[state] = { verifier, createdAt: Date.now() };

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });

  res.redirect(`${AIRTABLE_URL}/oauth2/v1/authorize?${params}`);
});

// Step 2: Airtable redirects back here with a code
router.get("/airtable/callback", async (req, res) => {
  const { code, state, error } = req.query;

  if (error) return res.status(400).json({ error });

  const cached = authorizationCache[state];
  if (!cached) return res.status(400).json({ error: "invalid_state" });

  delete authorizationCache[state];

  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    grant_type: "authorization_code",
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: cached.verifier,
  });

  const headers = { "Content-Type": "application/x-www-form-urlencoded" };

  if (CLIENT_SECRET) {
    headers["Authorization"] =
      "Basic " +
      Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
  }

  const response = await fetch(`${AIRTABLE_URL}/oauth2/v1/token`, {
    method: "POST",
    headers,
    body,
  });

  const tokens = await response.json();

  if (!response.ok) return res.status(response.status).json(tokens);

  const whoami = await fetch("https://api.airtable.com/v0/meta/whoami", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const { id: airtableUserId } = await whoami.json();

  await Token.findOneAndUpdate(
    { airtableUserId },
    {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      scope: tokens.scope,
    },
    { upsert: true, returnDocument: "after" },
  );

  res.json({ airtableUserId, scope: tokens.scope });
});

// Step 3: refresh an expired access token
router.post("/airtable/refresh", async (req, res) => {
  const { refresh_token } = req.body;
  if (!refresh_token)
    return res.status(400).json({ error: "missing refresh_token" });

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token,
  });

  const headers = { "Content-Type": "application/x-www-form-urlencoded" };

  if (CLIENT_SECRET) {
    headers["Authorization"] =
      "Basic " +
      Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
  }

  const response = await fetch(`${AIRTABLE_URL}/oauth2/v1/token`, {
    method: "POST",
    headers,
    body,
  });

  const tokens = await response.json();

  if (!response.ok) return res.status(response.status).json(tokens);

  res.json(tokens);
});

// Scraping cookies: opens a browser for the user to log in, then captures and
// persists the Airtable session cookies (see lib/getAuthCookie for the why).
router.get("/airtable/cookie", async (req, res) => {
  const { airtableUserId } = req.query;
  if (!airtableUserId)
    return res.status(400).json({ error: "missing airtableUserId" });

  await getAuthCookie(airtableUserId);
  res.json({ ok: true });
});

module.exports = router;
