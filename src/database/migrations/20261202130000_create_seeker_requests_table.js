exports.up = async function (knex) {
  await knex.schema.createTable("seeker_requests", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("seeker_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.string("property_type", 80).notNullable();
    table.string("state", 100).notNullable();
    table.string("lga", 100).notNullable();
    table.string("area", 150).nullable();
    table.decimal("min_budget", 14, 2).nullable();
    table.decimal("max_budget", 14, 2).notNullable();
    table.integer("bedrooms").nullable();
    table.integer("bathrooms").nullable();
    table.text("description").notNullable();
    table.date("move_in_date").nullable();
    table.enu("status", ["open", "closed"]).notNullable().defaultTo("open");
    table.timestamps(true, true);
    table.index(["status", "state", "lga"]);
    table.index(["seeker_id", "status"]);
    table.index(["property_type"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("seeker_requests");
};
