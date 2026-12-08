exports.up = async function (knex) {
  await knex.schema.createTable("duplicate_photo_checks", (table) => {
    table.uuid("id").primary();
    table.uuid("image_id").notNullable().unique()
      .references("id").inTable("property_images").onDelete("CASCADE");
    table.string("detection_status", 20).notNullable().defaultTo("pending");
    table.string("review_status", 30).notNullable().defaultTo("pending");
    table.text("failure_reason");
    table.uuid("reviewed_by").references("id").inTable("users").onDelete("SET NULL");
    table.text("admin_notes");
    table.timestamp("reviewed_at", { useTz: true });
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp("updated_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.check("detection_status IN ('pending', 'completed', 'failed')", [], "duplicate_photo_checks_detection_status_check");
    table.check("review_status IN ('pending', 'confirmed_duplicate', 'not_duplicate', 'action_taken')", [], "duplicate_photo_checks_review_status_check");
    table.index(["detection_status", "review_status", "created_at"]);
  });

  await knex.schema.createTable("duplicate_photo_matches", (table) => {
    table.uuid("id").primary();
    table.uuid("check_id").notNullable()
      .references("id").inTable("duplicate_photo_checks").onDelete("CASCADE");
    table.uuid("matched_image_id").notNullable()
      .references("id").inTable("property_images").onDelete("CASCADE");
    table.integer("hamming_distance").notNullable();
    table.string("classification", 50).notNullable().defaultTo("potential_duplicate");
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(["check_id", "matched_image_id"]);
    table.check("hamming_distance >= 0 AND hamming_distance <= 64", [], "duplicate_photo_matches_hamming_distance_check");
    table.index(["matched_image_id"]);
    table.index(["check_id", "hamming_distance"]);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists("duplicate_photo_matches");
  await knex.schema.dropTableIfExists("duplicate_photo_checks");
};
