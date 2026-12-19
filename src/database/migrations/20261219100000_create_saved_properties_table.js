exports.up = async function (knex) {
  await knex.schema.createTable("saved_properties", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("user_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("property_id").notNullable().references("id").inTable("properties").onDelete("CASCADE");
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(["user_id", "property_id"]);
    table.index(["user_id", "created_at"]);
    table.index(["property_id"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("saved_properties");
};
