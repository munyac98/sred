const { Queue } = require("bullmq");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const schemaQueue = new Queue("schema", { connection, prefix: "{sred}" });
const ticketsQueue = new Queue("tickets", { connection, prefix: "{sred}" });
const revisionsQueue = new Queue("revisions", { connection, prefix: "{sred}" });
const usersQueue = new Queue("users", { connection, prefix: "{sred}" });

function enqueue(queue, name, airtableUserId) {
  return queue.add(
    name,
    { airtableUserId },
    {
      jobId: `${name}-${airtableUserId}`,
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: true,
      removeOnFail: true,
    },
  );
}

module.exports = { schemaQueue, ticketsQueue, revisionsQueue, usersQueue, enqueue };
