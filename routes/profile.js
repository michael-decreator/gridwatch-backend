const express = require("express");
const pool = require("../db");
const authenticateUser = require("../middleware/auth");

const router = express.Router();

// ==========================================
// VIEW PROFILE
// ==========================================

router.get("/", authenticateUser, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, full_name, email, city,
                    neighborhood, backup_setup, role,
                    created_at
             FROM users
             WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Could not retrieve profile"
        });
    }
});

// ==========================================
// PROFILE STATISTICS
// ==========================================

router.get("/stats", authenticateUser, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                ) AS total_reports,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND is_deleted = false
                ) AS active_reports,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND is_verified = true
                    AND is_deleted = false
                ) AS verified_reports,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND is_verified = false
                    AND is_deleted = false
                ) AS unverified_reports,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND is_deleted = true
                ) AS removed_reports,

                (
                    SELECT COUNT(*)::int
                    FROM confirmations c
                    JOIN outage_reports r
                    ON c.report_id = r.id
                    WHERE r.user_id = $1
                    AND r.is_deleted = false
                ) AS confirmations_received,

                (
                    SELECT COUNT(*)::int
                    FROM confirmations c
                    JOIN outage_reports r
                    ON c.report_id = r.id
                    WHERE c.user_id = $1
                    AND r.is_deleted = false
                ) AS confirmations_given,

                (
                    SELECT COUNT(DISTINCT b.tip_id)::int
                    FROM bookmarks b
                    JOIN safety_tips s
                    ON b.tip_id = s.id
                    WHERE b.user_id = $1
                    AND s.is_deleted = false
                ) AS saved_safety_tips,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND status = 'Power On'
                    AND is_deleted = false
                ) AS power_on_reports,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND status = 'Outage'
                    AND is_deleted = false
                ) AS outage_reports,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE user_id = $1
                    AND status = 'Low Voltage'
                    AND is_deleted = false
                ) AS low_voltage_reports,

                users.created_at AS member_since

             FROM users
             WHERE users.id = $1`,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error("Profile statistics error:", error.message);

        res.status(500).json({
            message: "Could not retrieve profile statistics"
        });
    }
});

// ==========================================
// UPDATE PROFILE
// ==========================================

router.put("/", authenticateUser, async (req, res) => {
    try {
        const {
            full_name,
            city,
            neighborhood,
            backup_setup
        } = req.body || {};

        if (
            typeof full_name !== "string" ||
            typeof city !== "string" ||
            typeof neighborhood !== "string" ||
            !full_name.trim() ||
            !city.trim() ||
            !neighborhood.trim()
        ) {
            return res.status(400).json({
                message: "Please fill in the required fields"
            });
        }

        if (
            backup_setup !== undefined &&
            backup_setup !== null &&
            typeof backup_setup !== "string"
        ) {
            return res.status(400).json({
                message: "Invalid backup power setup"
            });
        }

        const result = await pool.query(
            `UPDATE users
             SET full_name = $1,
                 city = $2,
                 neighborhood = $3,
                 backup_setup = $4
             WHERE id = $5
             RETURNING id, full_name, email, city,
                       neighborhood, backup_setup, role,
                       created_at`,
            [
                full_name.trim(),
                city.trim(),
                neighborhood.trim(),
                typeof backup_setup === "string"
                    ? backup_setup.trim()
                    : null,
                req.user.id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            message: "Profile updated successfully",
            user: result.rows[0]
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Profile update failed"
        });
    }
});

module.exports = router;