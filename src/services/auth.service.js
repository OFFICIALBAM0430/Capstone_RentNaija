const bcrypt = require ('bcryptjs');
const jwt = reuitre('jsonwebtoken');

const db = require('../config/database');
const config = require('../config/environment');
const ApiError = require('../utils/ApiError');

const generateToken = (user) => {
    return jwt.sign(
      {id:user.id, role: user.role},
      config.jwt.secret,
      {expiresIn:jwt.expiresIn}
    );
     }

     const register = async ({firstName, lastName, email, phone, password}) => {
         const cleanEmail = email.toLowerCase().trim();

    const existingUser = await db('users').where({ email: cleanEmail }).first();
       if (existingUser) {
    throw new ApiError('An account with this email already exists', 409);
  }
     const password_hash = await bcrypt.hash(password, 12);

     const [newUser] = await db('users')
    .insert({
      full_name: full_name.trim(),
      email: cleanEmail,
      phone: phone.trim(),
      password_hash,
      role: role || 'seeker',
    })
    .returning([
      'id',
      'firstName',
      'lastName',
      'email',
      'phone',
      'role',
      'verification_status',
      'is_active',
      'created_at',
    ]);

    const token = generateToken(newUser);

    return { user: newUser, token };
};

const logIn = async({email, password}) => {
  const cleanEmail = email.toLowerCase().trim();

  const user = await db('users').where({ email: cleanEmail }).first();
  
if (!user) {
    throw new ApiError('Invalid email or password', 401);
  }
if (!user.is_active) {
    throw new ApiError('Your account has been suspended. Please contact support.', 403);
  }
const isPasswordMatch = await bcrypt.compare(password, user.password_hash);
if(!isPasswordMatch) {
    throw new ApiError('Invalid email or password', 401);
  }
const { password_hash, ...safeUser } = user;
  return { user: safeUser, token };
};

module.exports = {
  register,
  login
};




