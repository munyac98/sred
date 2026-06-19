const { Schema, model } = require("mongoose");

const tableSchema = new Schema(
  {
    airtableId: { type: String, required: true, unique: true },
    baseId: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    primaryFieldId: { type: String },
    fields: { type: [Schema.Types.Mixed], default: [] },
    views: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

module.exports = model("Table", tableSchema);
