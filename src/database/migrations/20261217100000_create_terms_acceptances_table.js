exports.up = async function (knex) {
  await knex.schema.createTable("terms_acceptances", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("user_id").notNullable()
      .references("id").inTable("users").onDelete("CASCADE");
    table.string("terms_version", 40).notNullable();
    table.timestamp("accepted_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.string("acceptance_method", 40).notNullable().defaultTo("in_app");
    table.string("ip_address", 64).nullable();
    table.text("user_agent").nullable();
    table.unique(["user_id", "terms_version"]);
    table.index(["terms_version", "accepted_at"]);
  });
};
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("terms_acceptances");
};
