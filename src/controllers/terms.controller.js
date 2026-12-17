const db = require("../config/database");
const ApiResponse = require("../utils/ApiResponse");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// Replace this provisional text/version after Product/Legal approval.
const CURRENT_TERMS = {
  version: "1.0.0-draft",
  status: "draft",
  effective_at: null,
  title: "RentNaija Terms and Conditions",
  content: "DRAFT — These Terms and Conditions are provisional and will be replaced with approved wording. Users must provide accurate information, comply with applicable laws, respect other users, and use RentNaija only for lawful property discovery and listing activities. RentNaija may moderate content and restrict accounts in accordance with its published policies. This draft is not the final legal agreement.",
};

const getCurrent = asyncHandler(async (req, res) => {
  return res.status(200).json(
    ApiResponse(200, "Current Terms and Conditions retrieved.", CURRENT_TERMS)
  );
});

const getMyStatus = asyncHandler(async (req, res) => {
  const acceptance = await db("terms_acceptances")
    .where({ user_id: req.user.id, terms_version: CURRENT_TERMS.version })
    .first("terms_version", "accepted_at", "acceptance_method");

  return res.status(200).json(
    ApiResponse(200, "Terms acceptance status retrieved.", {
      current_version: CURRENT_TERMS.version,
      current_status: CURRENT_TERMS.status,
      accepted: Boolean(acceptance),
      acceptance: acceptance || null,
    })
  );
});

const acceptCurrent = asyncHandler(async (req, res) => {
  if (req.body?.accepted !== true) {
    throw new ApiError(422, "Explicit acceptance is required.");
  }
  if (req.body?.terms_version !== CURRENT_TERMS.version) {
    throw new ApiError(409, "The Terms and Conditions version has changed. Retrieve the current version and try again.");
  }

  const values = {
    user_id: req.user.id,
    terms_version: CURRENT_TERMS.version,
    acceptance_method: "in_app",
    ip_address: req.ip || null,
    user_agent: req.get("user-agent") || null,
  };

  const [created] = await db("terms_acceptances")
    .insert(values)
    .onConflict(["user_id", "terms_version"])
    .ignore()
    .returning(["terms_version", "accepted_at", "acceptance_method"]);

  const acceptance = created || await db("terms_acceptances")
    .where({ user_id: req.user.id, terms_version: CURRENT_TERMS.version })
    .first("terms_version", "accepted_at", "acceptance_method");

  return res.status(200).json(
    ApiResponse(200, "Terms and Conditions acceptance recorded.", {
      accepted: true,
      acceptance,
    })
  );
});

module.exports = { getCurrent, getMyStatus, acceptCurrent };
