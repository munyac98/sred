const { Router } = require("express");
const Base = require("../models/Base");
const Table = require("../models/Table");
const Ticket = require("../models/Ticket");
const Revision = require("../models/Revision");
const User = require("../models/User");

const router = Router();

// Whitelist of collections exposed to the API. Ideally each of these has
// their own route with more specific query capabilities,
// but this is a simple catch-all for demo purposes.
//
// Not authenticated for now (considered, left out to keep the demo simple).
const models = {
  bases: Base,
  tables: Table,
  tickets: Ticket,
  revisions: Revision,
  users: User,
};

const MAX_PAGE_SIZE = 50;
router.get("/:collection", async (req, res) => {
  const model = models[req.params.collection];
  if (!model) return res.status(404).json({ error: "unknown collection" });

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const pageSize = Math.min(parseInt(req.query.pageSize) || 25, MAX_PAGE_SIZE);
  const sort = req.query.sort
    ? { [req.query.sort]: req.query.order === "desc" ? -1 : 1 }
    : {};

  const [data, total] = await Promise.all([
    model
      .find()
      .sort(sort)
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    model.countDocuments(),
  ]);

  res.json({ data, total, page, pageSize });
});

router.get("/:collection/:id", async (req, res) => {
  const model = models[req.params.collection];
  if (!model) return res.status(404).json({ error: "unknown collection" });

  try {
    const doc = await model.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: "not found" });
    res.json(doc);
  } catch {
    res.status(400).json({ error: "invalid id" });
  }
});

module.exports = router;
