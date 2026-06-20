const { Worker } = require("bullmq");
const { createAirtableClient } = require("../lib/airtable");
const { syncBases } = require("../services/bases");
const { syncTables } = require("../services/tables");
const { ticketsQueue, enqueue } = require("../lib/queue");
const logger = require("../lib/logger");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const worker = new Worker(
  "schema",
  async (job) => {
    const { airtableUserId } = job.data;
    const log = logger.child({ jobId: job.id, airtableUserId });

    log.info("schema sync started");

    const client = await createAirtableClient(airtableUserId);
    await syncBases(client);
    await syncTables(client);

    await enqueue(ticketsQueue, "syncTickets", airtableUserId);
    log.info("tickets sync enqueued");
  },
  { connection, prefix: "{sred}" }
);

worker.on("completed", (job) =>
  logger.info({ jobId: job.id }, "schema sync completed")
);
worker.on("failed", (job, err) =>
  logger.error({ jobId: job.id, err: err.message }, "schema sync failed")
);

module.exports = worker;
