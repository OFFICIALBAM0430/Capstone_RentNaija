exports.up = async function (knex) {
  await knex.schema.createTable("property_reports", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("property_id").notNullable().references("id").inTable("properties").onDelete("RESTRICT");
    table.uuid("reporter_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.enu("reason", ["fake_listing", "incorrect_information", "duplicate_listing", "unavailable_property", "suspicious_contact", "other"]).notNullable();
    table.text("description").notNullable();
    table.enu("status", ["pending", "reviewing", "resolved", "dismissed"]).notNullable().defaultTo("pending");
    table.text("admin_notes").nullable();
    table.uuid("reviewed_by").nullable().references("id").inTable("users").onDelete("SET NULL");
    table.timestamp("reviewed_at").nullable();
    table.timestamps(true, true);
    table.index(["status", "created_at"]);
    table.index(["property_id", "status"]);
    table.index(["reporter_id", "created_at"]);
  });
};
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("property_reports");
};
