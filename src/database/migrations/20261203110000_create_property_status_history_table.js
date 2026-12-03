exports.up = async function (knex) {
  return knex.schema.createTable("property_status_history", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("property_id").notNullable()
      .references("id").inTable("properties").onDelete("CASCADE");
    table.uuid("changed_by").notNullable()
      .references("id").inTable("users").onDelete("RESTRICT");
    table.string("previous_status", 30).notNullable();
    table.string("new_status", 30).notNullable();
    table.timestamp("changed_at").notNullable().defaultTo(knex.fn.now());
    table.index(["property_id", "changed_at"]);
    table.index(["changed_by", "changed_at"]);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("property_status_history");
};
