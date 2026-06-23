const { z } = require("zod");
const User = require("../models/User");
const logger = require("../lib/logger");

const SCIM_URL = "https://airtable.com/scim/v2/Users";
const PAGE_SIZE = 100;

const UserResource = z.object({
  id: z.string(),
  userName: z.string().optional(),
  displayName: z.string().optional(),
  name: z.object({ formatted: z.string().optional() }).partial().optional(),
  emails: z.array(z.object({ value: z.string() })).optional(),
  active: z.boolean().optional(),
});

const ListResponse = z.object({
  Resources: z.array(UserResource).default([]),
  totalResults: z.number().optional(),
  itemsPerPage: z.number().optional(),
});

async function syncUsers(client) {
  let startIndex = 1;
  let total = 0;

  while (true) {
    const params = new URLSearchParams({
      startIndex: String(startIndex),
      count: String(PAGE_SIZE),
    });

    const data = await client.get(`${SCIM_URL}?${params}`);
    const { Resources, totalResults, itemsPerPage } = ListResponse.parse(data);

    if (!Resources.length) break;

    const ops = Resources.map((user) => ({
      updateOne: {
        filter: { airtableId: user.id },
        update: {
          airtableId: user.id,
          userName: user.userName,
          displayName: user.displayName || user.name?.formatted,
          email: user.emails?.[0]?.value || user.userName,
          active: user.active,
        },
        upsert: true,
      },
    }));

    await User.bulkWrite(ops, { ordered: false });
    total += Resources.length;

    const perPage = itemsPerPage || Resources.length;
    startIndex += perPage;
    logger.info(
      { startIndex, count: Resources.length, total },
      "users page synced",
    );

    if (totalResults && startIndex > totalResults) break;
  }

  logger.info({ total }, "users sync complete");
  return total;
}

module.exports = { syncUsers };
