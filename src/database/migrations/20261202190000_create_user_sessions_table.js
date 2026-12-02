exports.up = async function (knex) {
  await knex.schema.createTable("user_sessions", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("user_id").notNullable()
      .references("id").inTable("users").onDelete("CASCADE");
    table.uuid("token_id").notNullable().unique();
    table.timestamp("expires_at", { useTz: true }).notNullable();
    table.timestamp("revoked_at", { useTz: true }).nullable();
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());

    table.index(["user_id", "revoked_at"]);
    table.index(["expires_at"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("user_sessions");
};
