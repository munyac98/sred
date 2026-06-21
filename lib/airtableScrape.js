const { randomBytes } = require("crypto");
const Cookie = require("../models/Cookie");
const logger = require("./logger");

const ROW_URL = "https://airtable.com/v0.3/row";
const PAGE_LIMIT = 50;
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36";

const shortId = (prefix) => prefix + randomBytes(9).toString("base64url");

async function createScrapeClient(airtableUserId) {
  const cookieDoc = await Cookie.findOne({ airtableUserId });
  if (!cookieDoc) throw new Error(`No cookie found for user: ${airtableUserId}`);

  const log = logger.child({ airtableUserId });

  async function getRevisionHistory(recordId, baseId) {
    const pages = [];
    let offsetV2 = null;
    let page = 1;

    do {
      const params = new URLSearchParams({
        stringifiedObjectParams: JSON.stringify({
          limit: PAGE_LIMIT,
          offsetV2,
          shouldReturnDeserializedActivityItems: true,
          shouldIncludeRowActivityOrCommentUserObjById: true,
        }),
        requestId: shortId("req"),
        secretSocketId: shortId("soc"),
      });

      const response = await fetch(
        `${ROW_URL}/${recordId}/readRowActivitiesAndComments?${params}`,
        {
          headers: {
            accept: "application/json",
            cookie: cookieDoc.cookie,
            "x-airtable-application-id": baseId,
            "x-airtable-inter-service-client": "webClient",
            "x-requested-with": "XMLHttpRequest",
            "x-time-zone": "UTC",
            "x-user-locale": "en",
            "user-agent": USER_AGENT,
          },
        },
      );

      if (response.status === 401 || response.status === 403) {
        await Cookie.updateOne({ _id: cookieDoc._id }, { isValid: false });
        const err = new Error("Airtable cookies invalid or expired");
        err.code = "COOKIES_INVALID";
        throw err;
      }

      // TODO: handle rate limiting
      if (!response.ok) {
        const err = new Error("Revision history request failed");
        err.status = response.status;
        err.body = (await response.text()).slice(0, 300);
        throw err;
      }

      const body = await response.json();
      const data = body.data || body;
      pages.push(data);
      offsetV2 = data.offsetV2 || null;

      log.info({ recordId, page }, "revision history page fetched");
      page++;
    } while (offsetV2);

    return pages;
  }

  return { getRevisionHistory };
}

module.exports = { createScrapeClient };
