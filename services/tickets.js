const { z } = require("zod");
const Table = require("../models/Table");
const Ticket = require("../models/Ticket");
const logger = require("../lib/logger");

const PAGE_SIZE = 100;

const RecordSchema = z.object({
  id: z.string(),
  createdTime: z.string(),
  fields: z.record(z.unknown()),
  commentCount: z.number().optional(),
});

const RecordsResponseSchema = z.object({
  records: z.array(RecordSchema),
  offset: z.string().optional(),
});

async function syncTableTickets(client, baseId, tableId) {
  let offset;
  let total = 0;
  let page = 1;

  do {
    const params = new URLSearchParams({ pageSize: String(PAGE_SIZE) });
    if (offset) params.set("offset", offset);

    const data = await client.get(`/${baseId}/${tableId}?${params}`);
    const { records, offset: nextOffset } = RecordsResponseSchema.parse(data);

    const ops = records.map((record) => ({
      updateOne: {
        filter: { airtableId: record.id },
        update: {
          airtableId: record.id,
          baseId,
          tableId,
          fields: record.fields,
          recordCreatedTime: record.createdTime,
          commentCount: record.commentCount,
        },
        upsert: true,
      },
    }));

    if (ops.length) {
      await Ticket.bulkWrite(ops, { ordered: false });
      total += records.length;
    }

    logger.info(
      { baseId, tableId, page, count: records.length, total },
      "tickets page synced",
    );

    offset = nextOffset;
    page++;
  } while (offset);

  return total;
}

async function syncTickets(client, { tableId } = {}) {
  const tables = tableId
    ? await Table.find({ airtableId: tableId }, "airtableId baseId")
    : await Table.find({}, "airtableId baseId");

  let total = 0;

  for (const table of tables) {
    total += await syncTableTickets(client, table.baseId, table.airtableId);
  }

  logger.info({ total }, "tickets sync complete");

  return total;
}

module.exports = { syncTickets };
