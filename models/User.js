const { Schema, model } = require("mongoose");

const userSchema = new Schema(
  {
    airtableId: { type: String, required: true, unique: true },
    userName: { type: String },
    displayName: { type: String },
    email: { type: String },
    active: { type: Boolean },
  },
  { timestamps: true }
);

module.exports = model("User", userSchema);
