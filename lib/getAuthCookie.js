const puppeteer = require("puppeteer");
const Cookie = require("../models/Cookie");

const LOGIN_URL = "https://airtable.com/login";
const COOKIE_NAMES = ["__Host-airtable-session", "__Host-airtable-session.sig"];

async function getAuthCookie(airtableUserId) {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    // Signed up for the test account with google, this prevents
    ignoreDefaultArgs: ["--enable-automation"],
    args: ["--disable-blink-features=AutomationControlled"],
  });

  try {
    const [page] = await browser.pages();
    await page.goto(LOGIN_URL);

    // Wait for the user to finish logging in: both cookies set and off /login.
    let cookie;
    while (!cookie) {
      if (!page.url().includes("/login")) {
        const matched = (await page.cookies()).filter((c) => COOKIE_NAMES.includes(c.name));
        if (matched.length === COOKIE_NAMES.length) {
          cookie = matched.map((c) => `${c.name}=${c.value}`).join(";");
          break;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    return Cookie.findOneAndUpdate(
      { airtableUserId },
      { cookie, isValid: true },
      { upsert: true, returnDocument: "after" }
    );
  } finally {
    await browser.close().catch(() => {});
  }
}

module.exports = { getAuthCookie };

if (require.main === module) {
  const mongoose = require("mongoose");
  const connectDB = require("../db");
  const Token = require("../models/Token");

  (async () => {
    process.env.MONGO_URI =
      process.env.MONGO_URI || "mongodb://localhost:27017/sred";
    await connectDB();

    let airtableUserId = process.argv[2];
    if (!airtableUserId) {
      const token = await Token.findOne({}, "airtableUserId").lean();
      airtableUserId = token?.airtableUserId;
    }

    if (!airtableUserId) {
      console.error("No airtableUserId given and no connected token found.");
      process.exit(1);
    }

    await getAuthCookie(airtableUserId);
    console.log(`Cookies captured for ${airtableUserId}`);
    await mongoose.disconnect();
  })();
}
