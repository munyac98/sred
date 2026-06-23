const { Worker } = require("bullmq");
const { createAirtableClient } = require("../lib/airtable");
const { syncUsers } = require("../services/users");
const logger = require("../lib/logger");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const worker = new Worker(
  "users",
  async (job) => {
    const { airtableUserId } = job.data;
    const log = logger.child({ jobId: job.id, airtableUserId });

    log.info("users sync started");

    const client = await createAirtableClient(airtableUserId);
    return syncUsers(client);
  },
  { connection, prefix: "{sred}" }
);

worker.on("completed", (job) =>
  logger.info({ jobId: job.id }, "users sync completed")
);
worker.on("failed", (job, err) =>
  logger.error({ jobId: job.id, err: err.message }, "users sync failed")
);

module.exports = worker;
