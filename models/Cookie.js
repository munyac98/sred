const { Schema, model } = require("mongoose");

const cookieSchema = new Schema(
  {
    airtableUserId: { type: String, required: true, unique: true },
    cookie: { type: String, required: true },
    isValid: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = model("Cookie", cookieSchema);
