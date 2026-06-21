const { Worker } = require("bullmq");
const { createScrapeClient } = require("../lib/airtableScrape");
const { syncRevisions } = require("../services/revisionHistory");
const logger = require("../lib/logger");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const worker = new Worker(
  "revisions",
  async (job) => {
    const { airtableUserId } = job.data;
    const log = logger.child({ jobId: job.id, airtableUserId });

    log.info("revisions sync started");

    const client = await createScrapeClient(airtableUserId);
    return syncRevisions(client);
  },
  { connection, prefix: "{sred}" }
);

worker.on("completed", (job) =>
  logger.info({ jobId: job.id }, "revisions sync completed")
);
worker.on("failed", (job, err) =>
  logger.error({ jobId: job.id, err: err.message }, "revisions sync failed")
);

module.exports = worker;
