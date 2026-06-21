const { Schema, model } = require("mongoose");

const revisionSchema = new Schema(
  {
    uuid: { type: String, required: true },
    issueId: { type: String, required: true },
    columnType: { type: String, required: true },
    oldValue: { type: String },
    newValue: { type: String },
    createdDate: { type: Date },
    authoredBy: { type: String },
  },
  { timestamps: true }
);

revisionSchema.index({ issueId: 1, uuid: 1, columnType: 1 }, { unique: true });

module.exports = model("Revision", revisionSchema);
