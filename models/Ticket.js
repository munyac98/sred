const { Schema, model } = require("mongoose");

const ticketSchema = new Schema(
  {
    airtableId: { type: String, required: true, unique: true },
    baseId: { type: String, required: true },
    tableId: { type: String, required: true },
    fields: { type: Schema.Types.Mixed, default: {} },
    recordCreatedTime: { type: Date },
    commentCount: { type: Number },
  },
  { timestamps: true }
);

module.exports = model("Ticket", ticketSchema);
