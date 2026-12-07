/**
 * Add the listing attributes and freshness controls required by property search.
 * Existing listings are deliberately left unconfirmed: an edit timestamp is not
 * evidence that an advertiser has reconfirmed availability.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable("properties", (table) => {
    table.string("neighbourhood", 150).nullable();
    table.integer("toilets").notNullable().defaultTo(0);
    table.integer("parking_spaces").notNullable().defaultTo(0);
    table.string("furnishing_status", 30).nullable();
    table.boolean("is_serviced").notNullable().defaultTo(false);
    table.boolean("is_shared").notNullable().defaultTo(false);
    table.decimal("plot_size_sqm", 14, 2).nullable();
    table.string("property_reference", 20).nullable();
    table.timestamp("availability_confirmed_at").nullable();
    table.timestamp("availability_expires_at").nullable();
  });

  await knex.raw(`
    UPDATE properties
    SET property_reference = 'RN-' || upper(substr(replace(id::text, '-', ''), 1, 10))
    WHERE property_reference IS NULL
  `);
  await knex.schema.alterTable("properties", (table) => {
    table.unique(["property_reference"]);
    table.index(["availability_expires_at"]);
    table.index(["rent_period", "rent_amount"]);
    table.index(["property_type", "bedrooms"]);
  });

  await knex.schema.createTable("property_availability_history", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("property_id").notNullable().references("id").inTable("properties").onDelete("CASCADE");
    table.uuid("confirmed_by").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.timestamp("confirmed_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("expires_at").notNullable();
    table.index(["property_id", "confirmed_at"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("property_availability_history");
  await knex.schema.alterTable("properties", (table) => {
    table.dropIndex(["property_type", "bedrooms"]);
    table.dropIndex(["rent_period", "rent_amount"]);
    table.dropIndex(["availability_expires_at"]);
    table.dropUnique(["property_reference"]);
    table.dropColumn("availability_expires_at");
    table.dropColumn("availability_confirmed_at");
    table.dropColumn("property_reference");
    table.dropColumn("plot_size_sqm");
    table.dropColumn("is_shared");
    table.dropColumn("is_serviced");
    table.dropColumn("furnishing_status");
    table.dropColumn("parking_spaces");
    table.dropColumn("toilets");
    table.dropColumn("neighbourhood");
  });
};
