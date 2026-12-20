const jwt = require("jsonwebtoken");
const pool = require("../db");

async function authenticateUser(req, res, next) {

    const authHeader = req.headers.authorization;

    // Check whether a token was provided
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied. Please log in"
        });
    }

    const token = authHeader.split(" ")[1];

    let decoded;

    // Verify the JWT token
    try {
        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

    try {

        // Retrieve the user's current account status
        const result = await pool.query(
            `SELECT
                id,
                role,
                is_suspended
             FROM users
             WHERE id = $1`,
            [decoded.id]
        );

        // Check whether the account still exists
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "User account no longer exists"
            });
        }

        const user = result.rows[0];

        // Block suspended users
        if (user.is_suspended) {
            return res.status(403).json({
                message: "Your account has been suspended. Please contact support.",
                code: "ACCOUNT_SUSPENDED"
            });
        }

        // Attach current user information
        req.user = {
            ...decoded,
            id: user.id,
            role: user.role
        };

        // Allow access to the protected endpoint
        next();

    } catch (error) {

        console.error("Authentication error:", error.message);

        return res.status(500).json({
            message: "Authentication failed"
        });
    }
}

module.exports = authenticateUser;