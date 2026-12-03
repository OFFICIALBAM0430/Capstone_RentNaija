const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const assertVerifiedLister = (user) => {
  if (!user || !["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and agents can manage property listings.");
  }
};
const getProperty = async (propertyId) => {
  const property = await db("properties").where({ id: propertyId }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  return property;
};
const assertCanManageProperty = async (propertyId, user) => {
  assertVerifiedLister(user);
  const property = await getProperty(propertyId);
  if (property.owner_id === user.id) return property;
  if (user.role !== "agent") throw new ApiError(403, "You are not authorised to manage this property.");
  const authorization = await db("property_agent_authorizations")
    .where({ property_id: propertyId, landlord_id: property.owner_id, agent_id: user.id })
    .whereNull("revoked_at").first("id");
  if (!authorization) throw new ApiError(403, "The landlord has not authorised you to manage this property.");
  return property;
};
const authorizeAgent = async (propertyId, landlord, agentId) => {
  if (!landlord || landlord.role !== "landlord" || landlord.verification_status !== "verified") {
    throw new ApiError(403, "Only a verified landlord can authorise an agent.");
  }
  const property = await getProperty(propertyId);
  if (property.owner_id !== landlord.id) throw new ApiError(403, "You can only authorise agents for your own properties.");
  const agent = await db("users").where({ id: agentId }).first("id", "role", "verification_status", "is_active");
  if (!agent || !agent.is_active || agent.role !== "agent" || agent.verification_status !== "verified") {
    throw new ApiError(422, "The selected user must be an active, verified agent.");
  }
  const profile = await db("lister_profiles")
    .where({ user_id: agentId, lister_type: "authorised_agent", approval_status: "approved" }).first("id");
  if (!profile) throw new ApiError(422, "The agent must have an approved authorised-agent lister profile.");
  const [authorization] = await db("property_agent_authorizations")
    .insert({ property_id: propertyId, landlord_id: landlord.id, agent_id: agentId, revoked_at: null })
    .onConflict(["property_id", "agent_id"])
    .merge({ landlord_id: landlord.id, revoked_at: null, updated_at: db.fn.now() })
    .returning("*");
  return authorization;
};
const revokeAgent = async (propertyId, landlord, agentId) => {
  if (!landlord || landlord.role !== "landlord" || landlord.verification_status !== "verified") {
    throw new ApiError(403, "Only a verified landlord can revoke an agent's authorisation.");
  }
  const property = await getProperty(propertyId);
  if (property.owner_id !== landlord.id) throw new ApiError(403, "You can only revoke agents for your own properties.");
  const updated = await db("property_agent_authorizations")
    .where({ property_id: propertyId, landlord_id: landlord.id, agent_id: agentId })
    .whereNull("revoked_at").update({ revoked_at: db.fn.now(), updated_at: db.fn.now() });
  if (!updated) throw new ApiError(404, "Active agent authorisation not found.");
  return { property_id: propertyId, agent_id: agentId, revoked: true };
};
const listAuthorizedPropertyIds = async (agentId) => {
  const rows = await db("property_agent_authorizations").where({ agent_id: agentId })
    .whereNull("revoked_at").select("property_id");
  return rows.map((row) => row.property_id);
};
module.exports = { assertCanManageProperty, authorizeAgent, revokeAgent, listAuthorizedPropertyIds };
