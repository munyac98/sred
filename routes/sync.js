const { Router } = require("express");
const { basesQueue } = require("../lib/queue");

const router = Router();

router.get("/bases", async (req, res) => {
  const { airtableUserId } = req.query;
  if (!airtableUserId) return res.status(400).json({ error: "missing airtableUserId" });

  const job = await basesQueue.add("syncBases", { airtableUserId }, {
    jobId: `syncBases:${airtableUserId}`,
  });
  res.json({ jobId: job.id });
});

module.exports = router;
