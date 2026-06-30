const jwt = require('jsonwebtoken')
require('dotenv').config()

 const protect = (req, res, next) => {
  try {
    // Step 1 — check if authorization header exists
    // token is sent in headers like this:
    // Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' })
    }

    // Step 2 — extract the token
    // authHeader looks like "Bearer tokenstring"
    // .split(' ') gives us ["Bearer", "tokenstring"]
    // [1] gives us just the token string
    const token = authHeader.split(' ')[1]

    // Step 3 — verify the token using our secret key
    // if token is expired or tampered — jwt.verify will throw an error
    // if valid — it returns the decoded payload { id, role, iat, exp }
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // Step 4 — attach decoded user data to req.user
    // now any route after this middleware can access req.user.id and req.user.role
    req.user = decoded

    // Step 5 — call next() to pass request to the actual route handler
    next()

  } catch (err) {
    // jwt.verify throws error if token is invalid or expired
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}



const restrictTo = (...roles) => {
  return (req, res, next) => {
    // req.user was attached by protect middleware
    // req.user.role contains the role from the JWT token
    // roles is an array of allowed roles passed when setting up the route
    // example: restrictTo('donor') means only donors can access this route
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: 'You do not have permission to perform this action' 
      })
    }

    // role is allowed — pass request through
    next()
  }
}

module.exports = { protect, restrictTo }