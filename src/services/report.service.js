const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const createReport = async (user, data) => {
  const property = await db("properties").where({ id: data.property_id }).first();
  if (!property || property.status === "deactivated") throw new ApiError(404, "Property listing not found.");
  if (property.owner_id === user.id) throw new ApiError(422, "You cannot report your own listing.");
  const duplicate = await db("property_reports").where({ property_id: data.property_id, reporter_id: user.id })
    .whereIn("status", ["pending", "reviewing"]).first();
  if (duplicate) throw new ApiError(409, "You already have an open report for this listing.");
  const [report] = await db("property_reports").insert({
    property_id: data.property_id, reporter_id: user.id, reason: data.reason, description: data.description,
  }).returning("*");
  return report;
};
const listMyReports = async (userId) => db("property_reports")
  .join("properties", "property_reports.property_id", "properties.id")
  .where("property_reports.reporter_id", userId)
  .select("property_reports.id", "property_reports.property_id", "properties.title as property_title",
    "property_reports.reason", "property_reports.description", "property_reports.status",
    "property_reports.created_at", "property_reports.updated_at")
  .orderBy("property_reports.created_at", "desc");
const listReportsForAdmin = async (filters = {}) => {
  const applyFilters = (query) => {
    if (filters.status) query.where("property_reports.status", filters.status);
    if (filters.reason) query.where("property_reports.reason", filters.reason);
    return query;
  };
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const countResult = await applyFilters(db("property_reports"))
    .count({ total: "id" })
    .first();
  const total = Number(countResult?.total || 0);
  const reports = await applyFilters(
    db("property_reports")
      .join("properties", "property_reports.property_id", "properties.id")
      .join("users as reporters", "property_reports.reporter_id", "reporters.id")
      .select("property_reports.*", "properties.title as property_title", "properties.status as property_status",
        "reporters.first_name as reporter_first_name", "reporters.last_name as reporter_last_name",
        "reporters.email as reporter_email")
  ).orderBy("property_reports.created_at", "desc")
    .limit(limit)
    .offset((page - 1) * limit);
  return { reports, pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
};
const getReportForAdmin = async (id) => {
  const report = await db("property_reports").where({ id }).first();
  if (!report) throw new ApiError(404, "Property report not found.");
  const property = await db("properties").where({ id: report.property_id }).first();
  if (!property) throw new ApiError(404, "Reported property listing not found.");
  return { ...report, property };
};
const reviewReport = async (id, adminId, data) => {
  const report = await db("property_reports").where({ id }).first();
  if (!report) throw new ApiError(404, "Property report not found.");
  if (["resolved", "dismissed"].includes(report.status)) throw new ApiError(422, "This report has already been closed.");
  const [updated] = await db("property_reports").where({ id }).update({
    status: data.status, admin_notes: data.admin_notes || null, reviewed_by: adminId,
    reviewed_at: db.fn.now(), updated_at: db.fn.now(),
  }).returning("*");
  return updated;
};
module.exports = { createReport, listMyReports, listReportsForAdmin, getReportForAdmin, reviewReport };
