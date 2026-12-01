
exports.up = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.string("identity_document_type", 80).nullable();

    table.text("identity_evidence_url").nullable();

    table.string("authority_document_type", 80).nullable();

    table
      .enu("document_type", [
        "ownership_deed",
        "authorisation_letter",
        "utility_bill",
        "cac_certificate",
        "other",
      ])
      .nullable()
      .alter();

    table.text("evidence_url").nullable().alter();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.dropColumn("identity_document_type");
    table.dropColumn("identity_evidence_url");
    table.dropColumn("authority_document_type");

    table
      .enu("document_type", [
        "ownership_deed",
        "authorisation_letter",
        "utility_bill",
        "cac_certificate",
        "other",
      ])
      .notNullable()
      .alter();

    table.text("evidence_url").notNullable().alter();
  });
};
