const { Schema, model } = require("mongoose");

const tokenSchema = new Schema(
  {
    airtableUserId: { type: String, required: true, unique: true },
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    scope: { type: String },
  },
  { timestamps: true }
);

module.exports = model("Token", tokenSchema);
