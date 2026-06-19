const { z } = require("zod");
const Base = require("../models/Base");
const Table = require("../models/Table");
const logger = require("../lib/logger");

const FieldSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  description: z.string().optional(),
  options: z.unknown().optional(),
});

const ViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
});

const TableSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  primaryFieldId: z.string(),
  fields: z.array(FieldSchema),
  views: z.array(ViewSchema),
});

const TablesResponseSchema = z.object({
  tables: z.array(TableSchema),
});

async function syncTables(client, baseId) {
  const baseIds = baseId
    ? [baseId]
    : (await Base.find({}, "airtableId")).map((base) => base.airtableId);
  let total = 0;

  for (const id of baseIds) {
    const data = await client.get(`/meta/bases/${id}/tables`);
    const { tables } = TablesResponseSchema.parse(data);

    const ops = tables.map((table) => ({
      updateOne: {
        filter: { airtableId: table.id },
        update: {
          airtableId: table.id,
          baseId: id,
          name: table.name,
          description: table.description,
          primaryFieldId: table.primaryFieldId,
          fields: table.fields,
          views: table.views,
        },
        upsert: true,
      },
    }));

    if (ops.length) {
      await Table.bulkWrite(ops, { ordered: false });
      total += tables.length;
    }

    logger.info({ baseId: id, count: tables.length, total }, "tables synced for base");
  }

  logger.info({ total }, "tables sync complete");

  return total;
}

module.exports = { syncTables };
