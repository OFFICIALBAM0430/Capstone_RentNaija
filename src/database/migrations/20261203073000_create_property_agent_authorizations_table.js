exports.up = async function (knex) {
  return knex.schema.createTable("property_agent_authorizations", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("property_id").notNullable().references("id").inTable("properties").onDelete("CASCADE");
    table.uuid("landlord_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("agent_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.timestamp("revoked_at").nullable();
    table.timestamps(true, true);
    table.unique(["property_id", "agent_id"]);
    table.index(["agent_id", "revoked_at"]);
    table.index(["landlord_id", "property_id"]);
  });
};
exports.down = function (knex) {
  return knex.schema.dropTableIfExists("property_agent_authorizations");
};
