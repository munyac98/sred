const { Queue } = require("bullmq");

const connection = {
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
};

const basesQueue = new Queue("bases", { connection, prefix: "{sred}" });

module.exports = { basesQueue };
