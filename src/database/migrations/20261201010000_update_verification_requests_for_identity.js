exports.up = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.string("identity_document_type", 80).nullable();
    table.string("identity_evidence_reference", 255).nullable();
    table.string("authority_document_type", 80).nullable();
    table.string("authority_evidence_reference", 255).nullable();
  });

  await knex.raw(`
    ALTER TABLE verification_requests
    ALTER COLUMN document_type DROP NOT NULL,
    ALTER COLUMN evidence_url DROP NOT NULL
  `);
};

exports.down = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.dropColumn("identity_document_type");
    table.dropColumn("identity_evidence_reference");
    table.dropColumn("authority_document_type");
    table.dropColumn("authority_evidence_reference");
  });
};
