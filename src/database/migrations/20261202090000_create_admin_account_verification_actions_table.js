exports.up = async function (knex) {
  await knex.schema.createTable("admin_account_verification_actions", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("user_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("admin_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.string("previous_status", 30).notNullable();
    table.string("new_status", 30).notNullable();
    table.text("reason").notNullable();
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.index(["user_id"]);
    table.index(["admin_id"]);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("admin_account_verification_actions");
};
