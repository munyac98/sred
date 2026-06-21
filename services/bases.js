const { z } = require("zod");
const Base = require("../models/Base");
const logger = require("../lib/logger");

// checks the airtable api response is shaped how we expect before we use it
const BaseSchema = z.object({
  id: z.string(),
  name: z.string(),
  permissionLevel: z.string(),
});

const BasesResponseSchema = z.object({
  bases: z.array(BaseSchema),
  offset: z.string().optional(),
});

async function syncBases(client) {
  const allBases = [];
  let offset;
  let page = 1;

  do {
    const params = offset ? `?offset=${offset}` : "";
    const data = await client.get(`/meta/bases${params}`);
    const { bases, offset: nextOffset } = BasesResponseSchema.parse(data);

    const ops = bases.map((base) => ({
      updateOne: {
        filter: { airtableId: base.id },
        update: { airtableId: base.id, name: base.name, permissionLevel: base.permissionLevel },
        upsert: true,
      },
    }));

    try {
      // ordered: false lets MongoDB continue writing remaining docs if one fails
      await Base.bulkWrite(ops, { ordered: false });
      allBases.push(...bases);
      logger.info({ page, count: bases.length, total: allBases.length }, "bases page synced");
    } catch (err) {
      logger.error({ page, err: err.message }, "bases page failed, skipping");
    }

    offset = nextOffset;
    page++;
  } while (offset);

  logger.info({ total: allBases.length }, "bases sync complete");

  return allBases;
}

module.exports = { syncBases };
