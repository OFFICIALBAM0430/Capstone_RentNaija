
exports.up = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    
    table.string("identity_document_type", 80).nullable();
    table.text("identity_evidence_url").nullable();

  
    table.string("authority_document_type", 80).nullable();

    
    table.dropNullable("document_type");
    table.dropNullable("evidence_url");
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable("verification_requests", (table) => {
    table.dropColumn("identity_document_type");
    table.dropColumn("identity_evidence_url");
    table.dropColumn("authority_document_type");

    table.string("document_type").notNullable().alter();
    table.text("evidence_url").notNullable().alter();
  });
};
