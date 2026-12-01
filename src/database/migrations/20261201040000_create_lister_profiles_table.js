exports.up = async function (knex) {
  await knex.schema.createTable("lister_profiles", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("user_id").notNullable().unique().references("id").inTable("users").onDelete("CASCADE");
    table.string("display_name", 150).notNullable();
    table.enu("lister_type", ["landlord", "authorised_agent"]).notNullable();
    table.string("business_name", 150).nullable();
    table.text("bio").nullable();
    table.string("contact_phone", 25).notNullable();
    table.string("contact_email", 255).notNullable();
    table.string("business_address", 255).nullable();
    table.enu("approval_status", ["pending", "approved", "rejected"]).notNullable().defaultTo("pending");
    table.uuid("reviewed_by").nullable().references("id").inTable("users").onDelete("SET NULL");
    table.text("review_notes").nullable();
    table.timestamp("reviewed_at").nullable();
    table.timestamps(true, true);
    table.index(["approval_status"]);
    table.index(["lister_type"]);
  });
};
exports.down = function (knex) {
  return knex.schema.dropTableIfExists("lister_profiles");
};
