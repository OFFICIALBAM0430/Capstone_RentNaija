exports.up = async function (knex) {
  await knex.schema.createTable("enquiries", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("property_id").notNullable().references("id").inTable("properties").onDelete("RESTRICT");
    table.uuid("seeker_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.uuid("lister_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.text("message").notNullable();
    table.string("phone", 25).nullable();
    table.string("email", 150).nullable();
    table.enu("status", ["pending", "responded", "closed"]).notNullable().defaultTo("pending");
    table.text("lister_response").nullable();
    table.timestamp("responded_at").nullable();
    table.timestamps(true, true);
    table.index(["seeker_id", "created_at"]);
    table.index(["lister_id", "status"]);
    table.index(["property_id", "status"]);
  });
};
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("enquiries");
};
