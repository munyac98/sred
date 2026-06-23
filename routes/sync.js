const { Router } = require("express");
const Token = require("../models/Token");
const { schemaQueue, revisionsQueue, usersQueue, enqueue } = require("../lib/queue");

const router = Router();

const JOBS = {
  schema: [schemaQueue, "syncSchema"],
  revisions: [revisionsQueue, "syncRevisions"],
  users: [usersQueue, "syncUsers"],
};

router.post("/:type", async (req, res) => {
  const entry = JOBS[req.params.type];
  if (!entry) return res.status(404).json({ error: "unknown sync type" });

  const token = await Token.findOne({}, "airtableUserId").lean();
  if (!token) return res.status(400).json({ error: "no connected account" });

  const [queue, name] = entry;
  const job = await enqueue(queue, name, token.airtableUserId);
  res.json({ jobId: job.id, type: req.params.type });
});

module.exports = router;
