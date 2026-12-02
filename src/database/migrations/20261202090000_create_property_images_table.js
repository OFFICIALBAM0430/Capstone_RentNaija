exports.up = async function (knex) {
  await knex.schema.createTable("property_images", (table) => {
    table.uuid("id").primary();
    table.uuid("property_id").notNullable().references("id").inTable("properties").onDelete("CASCADE");
    table.text("url").notNullable();
    table.text("public_id").notNullable().unique();
    table.string("format", 20).notNullable();
    table.integer("bytes").notNullable();
    table.integer("width");
    table.integer("height");
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(["property_id", "created_at"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("property_images");
};