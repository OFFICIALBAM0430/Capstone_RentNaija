exports.up = function (knex) {
  return knex.schema.createTable("user_blocks", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("blocker_id").notNullable()
      .references("id").inTable("users").onDelete("CASCADE");
    table.uuid("blocked_id").notNullable()
      .references("id").inTable("users").onDelete("CASCADE");
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.unique(["blocker_id", "blocked_id"]);
    table.index(["blocked_id", "blocker_id"]);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("user_blocks");
};
