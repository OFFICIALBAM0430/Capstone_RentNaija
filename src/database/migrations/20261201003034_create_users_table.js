exports.up = async function (knex) {
  return knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('first_name', 120).notNullable();
    table.string('last_name', 120).notNullable();
    table.string('email', 150).notNullable().unique();
    table.string('phone', 25).notNullable();
    table.text('password_hash').notNullable();
    table
      .enum('role', ['seeker', 'landlord', 'agent', 'admin'])
      .notNullable()
      .defaultTo('seeker');
    table
      .enum('verification_status', ['unverified', 'pending', 'verified', 'rejected'])
      .notNullable()
      .defaultTo('unverified');
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamps(true, true);

    table.index(['email']);
    table.index(['role']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('users');
};


