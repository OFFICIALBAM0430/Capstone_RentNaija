exports.up = async function (knex) {
  return knex.schema.createTable("properties", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("owner_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.string("title", 150).notNullable();
    table.text("description").notNullable();
    table.string("property_type", 80).notNullable();
    table.string("state", 100).notNullable();
    table.string("lga", 100).notNullable();
    table.string("area", 150).notNullable();
    table.string("address", 255).nullable();
    table.decimal("rent_amount", 14, 2).notNullable();
    table.string("rent_period", 30).notNullable();
    table.integer("bedrooms").notNullable().defaultTo(0);
    table.integer("bathrooms").notNullable().defaultTo(0);
    table.jsonb("amenities").notNullable().defaultTo("[]");
    table.jsonb("extra_fees").notNullable().defaultTo("[]");
    table.enum("status", ["draft", "available", "unavailable", "rented", "deactivated"]).notNullable().defaultTo("draft");
    table.timestamps(true, true);
    table.index(["owner_id"]);
    table.index(["status"]);
    table.index(["state", "lga"]);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("properties");
};
