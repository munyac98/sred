const { Router } = require("express");
const { schemaQueue, enqueue } = require("../lib/queue");

const router = Router();

router.get("/schema", async (req, res) => {
  const { airtableUserId } = req.query;
  if (!airtableUserId)
    return res.status(400).json({ error: "missing airtableUserId" });

  const job = await enqueue(schemaQueue, "syncSchema", airtableUserId);
  res.json({ jobId: job.id });
});

module.exports = router;
