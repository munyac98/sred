const { Schema, model } = require("mongoose");

const baseSchema = new Schema(
  {
    airtableId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    permissionLevel: { type: String },
  },
  { timestamps: true }
);

module.exports = model("Base", baseSchema);
