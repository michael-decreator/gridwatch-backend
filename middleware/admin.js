const pool = require("../db");

const authorizeAdmin = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                message: "Please log in"
            });
        }

        const result = await pool.query(
            "SELECT role FROM users WHERE id = $1",
            [req.user.id]
        );

        if (
            result.rows.length === 0 ||
            result.rows[0].role !== "admin"
        ) {
            return res.status(403).json({
                message: "Access denied. Admin privileges required"
            });
        }

        next();

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Authorization failed"
        });
    }
};

module.exports = authorizeAdmin;