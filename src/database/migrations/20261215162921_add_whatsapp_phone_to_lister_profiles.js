exports.up = async function (knex) {
  await knex.schema.alterTable("lister_profiles", (table) => {
    table.string("whatsapp_phone", 25).nullable();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable("lister_profiles", (table) => {
    table.dropColumn("whatsapp_phone");
  });
};