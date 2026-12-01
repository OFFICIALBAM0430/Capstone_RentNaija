exports.up = function (knex) {
  return knex.schema.createTable('verification_requests', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table
      .enum('document_type', [
        'ownership_deed',
        'authorisation_letter',
        'utility_bill',
        'cac_certificate',
        'other',
      ])
      .notNullable();
    table.text('evidence_url').notNullable();
    table.text('submission_notes').nullable();
    table
      .enum('status', ['pending', 'approved', 'rejected'])
      .notNullable()
      .defaultTo('pending');
    table
      .uuid('reviewed_by')
      .nullable()
      .references('id')
      .inTable('users')
      .onDelete('SET NULL');
    table.text('admin_notes').nullable();
    table.timestamp('reviewed_at').nullable();
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('verification_requests');
};
