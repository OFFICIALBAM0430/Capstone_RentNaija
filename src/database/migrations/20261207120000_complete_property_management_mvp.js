/**
 * Complete the Property Management MVP data contract from the 7 Dec 2026
 * product benchmark: publication tracking, detail views and structured fees.
 * Plot sizes remain canonical square metres; API inputs may use sqm/acres/hectares.
 */
exports.up = async function (knex) {
  const has = (column) => knex.schema.hasColumn("properties", column);
  if (!(await has("city"))) await knex.schema.alterTable("properties", (t) => t.string("city", 120).nullable());
  if (!(await has("published_at"))) await knex.schema.alterTable("properties", (t) => t.timestamp("published_at").nullable());
  if (!(await has("views_count"))) await knex.schema.alterTable("properties", (t) => t.integer("views_count").notNullable().defaultTo(0));
  await knex.raw("UPDATE properties SET published_at = created_at WHERE status = 'available' AND published_at IS NULL");
  await knex.schema.alterTable("properties", (t) => {
    t.index(["published_at"]);
    t.index(["state", "city", "lga"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable("properties", (t) => {
    t.dropIndex(["state", "city", "lga"]);
    t.dropIndex(["published_at"]);
  });
  for (const column of ["views_count", "published_at", "city"]) {
    if (await knex.schema.hasColumn("properties", column)) {
      await knex.schema.alterTable("properties", (t) => t.dropColumn(column));
    }
  }
};
