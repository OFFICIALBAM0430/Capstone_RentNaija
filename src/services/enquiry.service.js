const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const assertNotBlocked = async (firstUserId, secondUserId) => {
  const blockedByFirst = await db("user_blocks")
    .where({ blocker_id: firstUserId, blocked_id: secondUserId })
    .first("id");
  const blockedBySecond = blockedByFirst || await db("user_blocks")
    .where({ blocker_id: secondUserId, blocked_id: firstUserId })
    .first("id");

  if (blockedBySecond) {
    throw new ApiError(403, "This interaction is unavailable because one user has blocked the other.");
  }
};

const assertApprovedAgent = async (user) => {
  if (!user || user.role !== "agent" || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified agents can access delegated enquiries.");
  }
  const profile = await db("lister_profiles")
    .where({
      user_id: user.id,
      lister_type: "authorised_agent",
      approval_status: "approved",
    })
    .first("id");
  if (!profile) {
    throw new ApiError(403, "Your authorised-agent lister profile must be approved.");
  }
};

const agentHasPropertyAccess = async (propertyId, ownerId, agentId) => {
  const authorization = await db("property_agent_authorizations")
    .where({
      property_id: propertyId,
      landlord_id: ownerId,
      agent_id: agentId,
    })
    .whereNull("revoked_at")
    .first("id");
  return Boolean(authorization);
};

const createEnquiry = async (user, data) => {
  if (user.role !== "seeker") {
    throw new ApiError(403, "Only seekers can send property enquiries.");
  }

  const property = await db("properties")
    .join("users", "properties.owner_id", "users.id")
    .join("lister_profiles", "properties.owner_id", "lister_profiles.user_id")
    .where("properties.id", data.property_id)
    .where("properties.status", "available")
    .where("properties.availability_expires_at", ">", db.fn.now())
    .whereNotNull("properties.availability_confirmed_at")
    .where("users.is_active", true)
    .where("users.verification_status", "verified")
    .where("lister_profiles.approval_status", "approved")
    .select("properties.id", "properties.owner_id")
    .first();

  if (!property) throw new ApiError(404, "Available property not found.");
  if (property.owner_id === user.id) {
    throw new ApiError(422, "You cannot enquire about your own property.");
  }

  await assertNotBlocked(user.id, property.owner_id);

  const [enquiry] = await db("enquiries").insert({
    property_id: property.id,
    seeker_id: user.id,
    lister_id: property.owner_id,
    message: data.message,
    phone: data.phone || user.phone,
    email: data.email || user.email,
  }).returning([
    "id", "property_id", "seeker_id", "lister_id", "message",
    "phone", "email", "status", "created_at", "updated_at",
  ]);

  return enquiry;
};

const listMyEnquiries = async (user) => {
  const query = db("enquiries")
    .join("properties", "enquiries.property_id", "properties.id")
    .select(
      "enquiries.id",
      "enquiries.property_id",
      "properties.title as property_title",
      "enquiries.seeker_id",
      "enquiries.lister_id",
      "enquiries.message",
      "enquiries.phone",
      "enquiries.email",
      "enquiries.status",
      "enquiries.lister_response",
      "enquiries.responded_at",
      "enquiries.created_at",
      "enquiries.updated_at"
    );

  if (user.role === "seeker") {
    query.where("enquiries.seeker_id", user.id);
  } else if (user.role === "landlord") {
    query.where("enquiries.lister_id", user.id);
  } else if (user.role === "agent") {
    await assertApprovedAgent(user);
    query.whereExists(function () {
      this.select(db.raw("1"))
        .from("property_agent_authorizations as paa")
        .whereRaw("paa.property_id = enquiries.property_id")
        .whereRaw("paa.landlord_id = enquiries.lister_id")
        .where("paa.agent_id", user.id)
        .whereNull("paa.revoked_at");
    });
  } else {
    throw new ApiError(403, "Only seekers, landlords and authorised agents can view enquiries.");
  }

  return query.orderBy("enquiries.created_at", "desc");
};

const updateEnquiry = async (id, user, data) => {
  const enquiry = await db("enquiries").where({ id }).first();
  if (!enquiry) throw new ApiError(404, "Enquiry not found.");

  if (user.role === "seeker" && enquiry.seeker_id === user.id) {
    if (enquiry.status !== "pending") {
      throw new ApiError(422, "Only pending enquiries can be withdrawn.");
    }
    const [updated] = await db("enquiries").where({ id })
      .update({ status: "closed", updated_at: db.fn.now() })
      .returning(["id", "property_id", "seeker_id", "lister_id", "status", "updated_at"]);
    return updated;
  }

  let canRespond = user.role === "landlord" && enquiry.lister_id === user.id;

  if (user.role === "agent") {
    await assertApprovedAgent(user);
    canRespond = await agentHasPropertyAccess(enquiry.property_id, enquiry.lister_id, user.id);
  }

  if (canRespond) {
    // A delegated agent is a separate party to the conversation. Check blocks
    // against both the property owner and the agent who is actually responding.
    await assertNotBlocked(enquiry.seeker_id, enquiry.lister_id);
    if (user.id !== enquiry.lister_id) {
      await assertNotBlocked(enquiry.seeker_id, user.id);
    }
    if (!data.lister_response || data.lister_response.trim().length < 2) {
      throw new ApiError(422, "A response message is required.");
    }
    if (enquiry.status === "closed") {
      throw new ApiError(422, "Closed enquiries cannot be updated.");
    }
    const [updated] = await db("enquiries").where({ id }).update({
      status: "responded",
      lister_response: data.lister_response.trim(),
      responded_at: db.fn.now(),
      updated_at: db.fn.now(),
    }).returning([
      "id", "property_id", "seeker_id", "lister_id", "status",
      "lister_response", "responded_at", "updated_at",
    ]);
    return updated;
  }

  if (user.role === "admin") {
    throw new ApiError(403, "Administrators cannot respond to property enquiries.");
  }
  throw new ApiError(403, "You do not have permission to update this enquiry.");
};

module.exports = { createEnquiry, listMyEnquiries, updateEnquiry };
