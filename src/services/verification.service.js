const db = require('../config/database');
const ApiError = require('../utils/ApiError');

const submitVerificationRequest = async (
  userId,
  { document_type, evidence_url, submission_notes }
) => {
  const user = await db('users').where({ id: userId }).first();

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  if (!['landlord', 'agent'].includes(user.role)) {
    throw new ApiError('Only landlords and authorised agents can request verification', 403);
  }

  if (user.verification_status === 'verified') {
    throw new ApiError('Your account is already verified', 400);
  }

  const existingPending = await db('verification_requests')
    .where({ user_id: userId, status: 'pending' })
    .first();

  if (existingPending) {
    throw new ApiError('You already have a verification request pending review', 409);
  }

  const createdRequest = await db.transaction(async (trx) => {
    const [request] = await trx('verification_requests')
      .insert({
        user_id: userId,
        document_type,
        evidence_url,
        submission_notes: submission_notes || null,
        status: 'pending',
      })
      .returning([
        'id',
        'user_id',
        'document_type',
        'status',
        'submission_notes',
        'created_at',
      ]);

    await trx('users')
      .where({ id: userId })
      .update({
        verification_status: 'pending',
        updated_at: trx.fn.now(),
      });

    return request;
  });

  return createdRequest;
};

const getVerificationStatus = async (userId) => {
  const user = await db('users')
    .select('id', 'role', 'verification_status')
    .where({ id: userId })
    .first();

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  const latestRequest = await db('verification_requests')
    .select(
      'id',
      'document_type',
      'status',
      'submission_notes',
      'admin_notes',
      'reviewed_at',
      'created_at'
    )
    .where({ user_id: userId })
    .orderBy('created_at', 'desc')
    .first();

  return {
    verification_status: user.verification_status,
    latest_request: latestRequest || null,
  };
};

module.exports = {
  submitVerificationRequest,
  getVerificationStatus,
};
