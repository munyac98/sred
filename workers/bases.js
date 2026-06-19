const { Worker } = require("bullmq");
const { createAirtableClient } = require("../lib/airtable");
const { syncBases } = require("../services/bases");
const logger = require("../lib/logger");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const worker = new Worker(
  "bases",
  async (job) => {
    const { airtableUserId } = job.data;
    const log = logger.child({ jobId: job.id, airtableUserId });

    log.info("bases sync started");

    const client = await createAirtableClient(airtableUserId);
    return syncBases(client);
  },
  { connection, prefix: "{sred}" }
);

worker.on("completed", (job) =>
  logger.info({ jobId: job.id }, "bases sync completed")
);
worker.on("failed", (job, err) =>
  logger.error({ jobId: job.id, err: err.message }, "bases sync failed")
);

module.exports = worker;
