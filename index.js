const express = require("express");
const connectDB = require("./db");
const authRouter = require("./routes/auth");
const syncRouter = require("./routes/sync");
const collectionsRouter = require("./routes/collections");

require("./workers/schema");
require("./workers/tickets");
require("./workers/revisions");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use("/auth", authRouter);
app.use("/sync", syncRouter);
app.use("/api", collectionsRouter);

app.get("/", (req, res) => {
  res.json({ status: "Home!" });
});

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});
