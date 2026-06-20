const { Worker } = require("bullmq");
const { createAirtableClient } = require("../lib/airtable");
const { syncTickets } = require("../services/tickets");
const logger = require("../lib/logger");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const worker = new Worker(
  "tickets",
  async (job) => {
    const { airtableUserId, tableId } = job.data;
    const log = logger.child({ jobId: job.id, airtableUserId });

    log.info("tickets sync started");

    const client = await createAirtableClient(airtableUserId);
    return syncTickets(client, { tableId });
  },
  { connection, prefix: "{sred}" }
);

worker.on("completed", (job) =>
  logger.info({ jobId: job.id }, "tickets sync completed")
);
worker.on("failed", (job, err) =>
  logger.error({ jobId: job.id, err: err.message }, "tickets sync failed")
);

module.exports = worker;
