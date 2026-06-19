const express = require("express");
const authRouter = require("./routes/auth");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use("/auth", authRouter);

app.get("/", (req, res) => {
  res.json({ status: "Home!" });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
