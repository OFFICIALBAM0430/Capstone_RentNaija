exports.up = async function (knex) {
  await knex.schema.createTable("password_reset_tokens", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("user_id").notNullable()
      .references("id").inTable("users").onDelete("CASCADE");
    table.string("token_hash", 64).notNullable().unique();
    table.timestamp("expires_at", { useTz: true }).notNullable();
    table.timestamp("used_at", { useTz: true }).nullable();
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(["user_id", "used_at"]);
    table.index(["expires_at"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("password_reset_tokens");
};
