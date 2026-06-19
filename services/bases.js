const { z } = require("zod");

const BaseSchema = z.object({
  id: z.string(),
  name: z.string(),
  permissionLevel: z.string(),
});

const BasesResponseSchema = z.object({
  bases: z.array(BaseSchema),
});

async function getBases(client) {
  const data = await client.get("/meta/bases");
  return BasesResponseSchema.parse(data);
}

module.exports = { getBases };
