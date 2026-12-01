exports.up = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.string("identity_evidence_format", 20).nullable();
    table.string("authority_evidence_format", 20).nullable();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.dropColumn("identity_evidence_format");
    table.dropColumn("authority_evidence_format");
  });
};
