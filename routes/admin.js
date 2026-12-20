const express = require("express");
const pool = require("../db");
const authenticateUser = require("../middleware/auth");
const authorizeAdmin = require("../middleware/admin");

const router = express.Router();

// Protect all administrator endpoints
router.use(authenticateUser, authorizeAdmin);

// Validate IDs
function validId(id) {
    return Number.isSafeInteger(id) &&
        id > 0 && id <= 2147483647;
}

// ========================================
// MODERATION LOGGING
// ========================================

async function logModeration(
    client,
    adminId,
    reportId,
    action,
    reason,
    previousState,
    newState
) {
    const result = await client.query(
        `INSERT INTO moderation_logs (
            admin_id,
            admin_name,
            report_id,
            action,
            reason,
            previous_state,
            new_state
        )
        SELECT
            id,
            full_name,
            $2,
            $3,
            $4,
            $5::jsonb,
            $6::jsonb
        FROM users
        WHERE id = $1 AND role = 'admin'
        RETURNING id`,
        [
            adminId,
            reportId,
            action,
            reason,
            JSON.stringify(previousState),
            JSON.stringify(newState)
        ]
    );

    if (result.rows.length !== 1) {
        throw new Error(
            "Unable to record administrator action"
        );
    }
}

// ========================================
// TEST ADMINISTRATOR ACCESS
// ========================================

router.get("/test", (req, res) => {
    res.status(200).json({
        message: "Admin access granted"
    });
});

// ========================================
// ADMIN DASHBOARD STATISTICS
// ========================================

router.get("/stats", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                (SELECT COUNT(*) FROM users)::int
                    AS total_users,

                (SELECT COUNT(*) FROM outage_reports)::int
                    AS total_reports,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE is_deleted = false)::int
                    AS active_reports,

                (SELECT COUNT(*) FROM (
                    SELECT DISTINCT ON (LOWER(BTRIM(area)))
                        status
                    FROM outage_reports
                    WHERE is_deleted = false
                      AND BTRIM(area) <> ''
                    ORDER BY LOWER(BTRIM(area)),
                             created_at DESC NULLS LAST,
                             id DESC
                 ) latest
                 WHERE latest.status = 'Outage')::int
                    AS active_outage_areas,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE is_deleted = true)::int
                    AS removed_reports,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE is_verified = true
                 AND is_deleted = false)::int
                    AS verified_reports,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE is_verified IS NOT TRUE
                 AND is_deleted = false)::int
                    AS unverified_reports,

                (SELECT COUNT(*)
                 FROM confirmations
                 JOIN outage_reports
                 ON confirmations.report_id = outage_reports.id
                 WHERE outage_reports.is_deleted = false)::int
                    AS total_confirmations,

                (SELECT COUNT(*) FROM safety_tips)::int
                    AS total_safety_tips,

                (SELECT COUNT(*) FROM safety_tips
                 WHERE is_deleted = false)::int
                    AS active_safety_tips,

                (SELECT COUNT(*) FROM safety_tips
                 WHERE is_deleted = true)::int
                    AS removed_safety_tips,

                (SELECT COUNT(*) FROM safety_tip_logs)::int
                    AS total_safety_tip_actions,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE status = 'Power On'
                 AND is_deleted = false)::int
                    AS power_on_reports,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE status = 'Outage'
                 AND is_deleted = false)::int
                    AS outage_reports,

                (SELECT COUNT(*) FROM outage_reports
                 WHERE status = 'Low Voltage'
                 AND is_deleted = false)::int
                    AS low_voltage_reports,

                (SELECT COUNT(*) FROM moderation_logs)::int
                    AS total_moderation_actions
        `);

        res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve dashboard statistics"
        });
    }
});

// ========================================
// VIEW ALL OUTAGE REPORTS
// ========================================

router.get("/outages", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                outage_reports.*,
                users.full_name AS reported_by,
                users.email AS reporter_email,
                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE confirmations.report_id = outage_reports.id
                ) AS confirmation_count
            FROM outage_reports
            JOIN users
                ON outage_reports.user_id = users.id
            ORDER BY outage_reports.id DESC
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve outage reports"
        });
    }
});

// ========================================
// VERIFY OR UNVERIFY OUTAGE REPORT
// ========================================

router.patch("/outages/:id/verify", async (req, res) => {

    let client;

    try {
        const reportId = Number(req.params.id);
        const { is_verified, reason } = req.body || {};

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        if (typeof is_verified !== "boolean") {
            return res.status(400).json({
                message: "Verification status must be true or false"
            });
        }

        client = await pool.connect();
        await client.query("BEGIN");

        const previous = await client.query(
            `SELECT * FROM outage_reports
             WHERE id = $1
             AND is_deleted = false
             FOR UPDATE`,
            [reportId]
        );

        if (previous.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Active outage report not found"
            });
        }

        if (previous.rows[0].is_verified === is_verified) {
            await client.query("ROLLBACK");

            return res.status(200).json({
                message: "Verification status is already set",
                report: previous.rows[0]
            });
        }

        const result = await client.query(
            `UPDATE outage_reports
             SET is_verified = $1
             WHERE id = $2
             RETURNING *`,
            [is_verified, reportId]
        );

        await logModeration(
            client,
            req.user.id,
            reportId,
            is_verified ? "VERIFY" : "UNVERIFY",
            typeof reason === "string" && reason.trim()
                ? reason.trim()
                : "Verification status updated",
            previous.rows[0],
            result.rows[0]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: is_verified
                ? "Report verified successfully"
                : "Report unverified successfully",
            report: result.rows[0]
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to update verification status"
        });

    } finally {
        if (client) client.release();
    }
});

// ========================================
// REMOVE OUTAGE REPORT
// ========================================

router.patch("/outages/:id/remove", async (req, res) => {

    let client;

    try {
        const reportId = Number(req.params.id);
        const { reason } = req.body || {};

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        if (typeof reason !== "string" || !reason.trim()) {
            return res.status(400).json({
                message: "A removal reason is required"
            });
        }

        client = await pool.connect();
        await client.query("BEGIN");

        const previous = await client.query(
            `SELECT * FROM outage_reports
             WHERE id = $1
             AND is_deleted = false
             FOR UPDATE`,
            [reportId]
        );

        if (previous.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Report not found or already removed"
            });
        }

        const result = await client.query(
            `UPDATE outage_reports
             SET is_deleted = true,
                 is_verified = false,
                 deleted_by = $1,
                 deleted_at = CURRENT_TIMESTAMP,
                 deletion_reason = $2
             WHERE id = $3
             RETURNING *`,
            [req.user.id, reason.trim(), reportId]
        );

        await logModeration(
            client,
            req.user.id,
            reportId,
            "REMOVE",
            reason.trim(),
            previous.rows[0],
            result.rows[0]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: "Report removed successfully",
            report: result.rows[0]
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to remove report"
        });

    } finally {
        if (client) client.release();
    }
});

// ========================================
// RESTORE OUTAGE REPORT
// ========================================

router.patch("/outages/:id/restore", async (req, res) => {

    let client;

    try {
        const reportId = Number(req.params.id);
        const { reason } = req.body || {};

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        client = await pool.connect();
        await client.query("BEGIN");

        const previous = await client.query(
            `SELECT * FROM outage_reports
             WHERE id = $1
             AND is_deleted = true
             FOR UPDATE`,
            [reportId]
        );

        if (previous.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Removed report not found"
            });
        }

        const result = await client.query(
            `UPDATE outage_reports
             SET is_deleted = false,
                 is_verified = false
             WHERE id = $1
             RETURNING *`,
            [reportId]
        );

        await logModeration(
            client,
            req.user.id,
            reportId,
            "RESTORE",
            typeof reason === "string" && reason.trim()
                ? reason.trim()
                : "Report restored by administrator",
            previous.rows[0],
            result.rows[0]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: "Report restored successfully",
            report: result.rows[0]
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to restore report"
        });

    } finally {
        if (client) client.release();
    }
});

// ========================================
// VIEW MODERATION HISTORY
// ========================================

router.get("/moderation-logs", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT *
            FROM moderation_logs
            ORDER BY created_at DESC, id DESC
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve moderation logs"
        });
    }
});

// ========================================
// VIEW, SEARCH AND FILTER USERS
// ========================================

router.get("/users", async (req, res) => {
    try {
        const { search, role, status } = req.query;

        let query = `
            SELECT
                users.id,
                users.full_name,
                users.email,
                users.city,
                users.neighborhood,
                users.backup_setup,
                users.role,
                users.is_suspended,
                users.suspended_at,
                users.suspension_reason,
                users.created_at,

                (
                    SELECT COUNT(*)::int
                    FROM outage_reports
                    WHERE outage_reports.user_id = users.id
                    AND outage_reports.is_deleted = false
                ) AS total_reports,

                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE confirmations.user_id = users.id
                ) AS total_confirmations

            FROM users
            WHERE 1 = 1
        `;

        const values = [];

        // Search by name, email, city or neighborhood
        if (search !== undefined) {

            if (typeof search !== "string") {
                return res.status(400).json({
                    message: "Invalid search value"
                });
            }

            values.push(`%${search.trim()}%`);

            query += `
                AND (
                    users.full_name ILIKE $${values.length}
                    OR users.email ILIKE $${values.length}
                    OR users.city ILIKE $${values.length}
                    OR users.neighborhood ILIKE $${values.length}
                )
            `;
        }

        // Filter by role
        if (role !== undefined) {

            if (!["user", "admin"].includes(role)) {
                return res.status(400).json({
                    message: "Invalid user role"
                });
            }

            values.push(role);
            query += ` AND users.role = $${values.length}`;
        }

        // Filter by account status
        if (status !== undefined) {

            if (status === "active") {

                query += " AND users.is_suspended = false";

            } else if (status === "suspended") {

                query += " AND users.is_suspended = true";

            } else {

                return res.status(400).json({
                    message: "Invalid account status"
                });
            }
        }

        query += " ORDER BY users.id DESC";

        const result = await pool.query(query, values);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve registered users"
        });
    }
});

// ========================================
// VIEW INDIVIDUAL USER PROFILE
// ========================================

router.get("/users/:id", async (req, res) => {
    try {
        const userId = Number(req.params.id);

        if (!validId(userId)) {
            return res.status(400).json({
                message: "Invalid user ID"
            });
        }

        // Retrieve user profile
        const userResult = await pool.query(
            `SELECT
                id,
                full_name,
                email,
                city,
                neighborhood,
                backup_setup,
                role,
                is_suspended,
                suspended_by,
                suspended_at,
                suspension_reason,
                created_at
             FROM users
             WHERE id = $1`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Retrieve user activity
        const activityResult = await pool.query(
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
                    AND is_deleted = true
                ) AS removed_reports,

                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE user_id = $1
                ) AS confirmations_made,

                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    JOIN outage_reports
                    ON confirmations.report_id = outage_reports.id
                    WHERE outage_reports.user_id = $1
                ) AS confirmations_received`,
            [userId]
        );

        // Retrieve recent reports
        const reportsResult = await pool.query(
            `SELECT
                outage_reports.id,
                outage_reports.area,
                outage_reports.status,
                outage_reports.estimated_duration,
                outage_reports.notes,
                outage_reports.is_verified,
                outage_reports.is_deleted,
                outage_reports.created_at,

                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE confirmations.report_id = outage_reports.id
                ) AS confirmation_count

             FROM outage_reports
             WHERE outage_reports.user_id = $1
             ORDER BY created_at DESC, id DESC
             LIMIT 10`,
            [userId]
        );

        // Retrieve account management history
        const historyResult = await pool.query(
            `SELECT
                id,
                admin_id,
                admin_name,
                action,
                reason,
                created_at
             FROM user_management_logs
             WHERE target_user_id = $1
             ORDER BY created_at DESC, id DESC
             LIMIT 20`,
            [userId]
        );

        res.status(200).json({
            user: userResult.rows[0],
            activity: activityResult.rows[0],
            recent_reports: reportsResult.rows,
            account_history: historyResult.rows
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve user profile"
        });
    }
});

// ========================================
// SUSPEND OR REACTIVATE USER
// ========================================

router.patch("/users/:id/:action", async (req, res) => {

    const userId = Number(req.params.id);
    const action = req.params.action;
    const reason = req.body?.reason;

    if (!validId(userId)) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    if (!["suspend", "reactivate"].includes(action)) {
        return res.status(400).json({
            message: "Invalid account management action"
        });
    }

    if (
        typeof reason !== "string" ||
        reason.trim().length === 0 ||
        reason.trim().length > 1000
    ) {
        return res.status(400).json({
            message: "A valid reason is required"
        });
    }

    // Prevent administrators from modifying themselves
    if (userId === Number(req.user.id)) {
        return res.status(403).json({
            message: "You cannot modify your own account status"
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        const adminResult = await client.query(
            `SELECT id, full_name, role, is_suspended
             FROM users
             WHERE id = $1`,
            [req.user.id]
        );

        const admin = adminResult.rows[0];

        if (
            !admin ||
            admin.role !== "admin" ||
            admin.is_suspended
        ) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                message: "Admin privileges required"
            });
        }

        // Retrieve and lock target account
        const userResult = await client.query(
            `SELECT
                id,
                full_name,
                role,
                is_suspended,
                suspended_by,
                suspended_at,
                suspension_reason
             FROM users
             WHERE id = $1
             FOR UPDATE`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "User not found"
            });
        }

        const previousState = userResult.rows[0];

        // Protect administrator accounts
        if (previousState.role === "admin") {
            await client.query("ROLLBACK");

            return res.status(403).json({
                message: "Administrator accounts cannot be modified"
            });
        }

        const shouldSuspend = action === "suspend";

        if (previousState.is_suspended === shouldSuspend) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                message: shouldSuspend
                    ? "User is already suspended"
                    : "User is already active"
            });
        }

        let updateResult;

        if (shouldSuspend) {

            // Suspend user
            updateResult = await client.query(
                `UPDATE users
                 SET
                     is_suspended = true,
                     suspended_by = $1,
                     suspended_at = CURRENT_TIMESTAMP,
                     suspension_reason = $2
                 WHERE id = $3
                 RETURNING
                     id,
                     full_name,
                     role,
                     is_suspended,
                     suspended_by,
                     suspended_at,
                     suspension_reason`,
                [admin.id, reason.trim(), userId]
            );

        } else {

            // Reactivate user
            updateResult = await client.query(
                `UPDATE users
                 SET
                     is_suspended = false,
                     suspended_by = NULL,
                     suspended_at = NULL,
                     suspension_reason = NULL
                 WHERE id = $1
                 RETURNING
                     id,
                     full_name,
                     role,
                     is_suspended,
                     suspended_by,
                     suspended_at,
                     suspension_reason`,
                [userId]
            );
        }

        const newState = updateResult.rows[0];

        // Record administrative action
        await client.query(
            `INSERT INTO user_management_logs (
                admin_id,
                admin_name,
                target_user_id,
                target_user_name,
                action,
                reason,
                previous_state,
                new_state
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
                admin.id,
                admin.full_name,
                userId,
                previousState.full_name,
                shouldSuspend ? "SUSPEND" : "REACTIVATE",
                reason.trim(),
                JSON.stringify(previousState),
                JSON.stringify(newState)
            ]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: shouldSuspend
                ? "User suspended successfully"
                : "User reactivated successfully",
            user: newState
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to update user account status"
        });

    } finally {
        if (client) client.release();
    }
});

// ========================================
// VIEW ALL SAFETY TIPS
// ========================================

router.get("/safety-tips", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                safety_tips.*,
                users.full_name AS creator_name
            FROM safety_tips
            LEFT JOIN users
                ON safety_tips.created_by = users.id
            ORDER BY safety_tips.id DESC
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve safety tips"
        });
    }
});

// ========================================
// CREATE SAFETY TIP
// ========================================

router.post("/safety-tips", async (req, res) => {

    const { title, category, content, reason } = req.body || {};

    if (
        typeof title !== "string" ||
        typeof category !== "string" ||
        typeof content !== "string" ||
        !title.trim() ||
        !category.trim() ||
        !content.trim()
    ) {
        return res.status(400).json({
            message: "Title, category and content are required"
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        const adminResult = await client.query(
            `SELECT id, full_name
             FROM users
             WHERE id = $1
             AND role = 'admin'
             AND is_suspended = false`,
            [req.user.id]
        );

        const admin = adminResult.rows[0];

        if (!admin) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                message: "Admin privileges required"
            });
        }

        // Create safety tip
        const result = await client.query(
            `INSERT INTO safety_tips
                (title, category, content, created_by)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                title.trim(),
                category.trim(),
                content.trim(),
                admin.id
            ]
        );

        const newTip = result.rows[0];

        // Record creation in audit log
        await client.query(
            `INSERT INTO safety_tip_logs (
                admin_id,
                admin_name,
                safety_tip_id,
                action,
                reason,
                previous_state,
                new_state
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                admin.id,
                admin.full_name,
                newTip.id,
                "CREATE",
                typeof reason === "string" && reason.trim()
                    ? reason.trim()
                    : "New safety tip created",
                null,
                JSON.stringify(newTip)
            ]
        );

        await client.query("COMMIT");

        res.status(201).json({
            message: "Safety tip created successfully",
            safety_tip: newTip
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to create safety tip"
        });

    } finally {
        if (client) client.release();
    }
});

// ========================================
// EDIT SAFETY TIP
// ========================================

router.put("/safety-tips/:id", async (req, res) => {

    const id = Number(req.params.id);
    const { title, category, content, reason } = req.body || {};

    if (!validId(id)) {
        return res.status(400).json({
            message: "Invalid safety tip ID"
        });
    }

    if (
        typeof title !== "string" ||
        typeof category !== "string" ||
        typeof content !== "string" ||
        !title.trim() ||
        !category.trim() ||
        !content.trim()
    ) {
        return res.status(400).json({
            message: "Title, category and content are required"
        });
    }

    if (typeof reason !== "string" || !reason.trim()) {
        return res.status(400).json({
            message: "A valid reason is required"
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        const adminResult = await client.query(
            `SELECT id, full_name
             FROM users
             WHERE id = $1
             AND role = 'admin'
             AND is_suspended = false`,
            [req.user.id]
        );

        const admin = adminResult.rows[0];

        if (!admin) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                message: "Admin privileges required"
            });
        }

        const existingResult = await client.query(
            `SELECT * FROM safety_tips
             WHERE id = $1
             FOR UPDATE`,
            [id]
        );

        if (existingResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Safety tip not found"
            });
        }

        const previousTip = existingResult.rows[0];

        // Prevent editing removed tips
        if (previousTip.is_deleted) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "Restore this safety tip before editing"
            });
        }

        // Prevent unnecessary updates
        if (
            previousTip.title === title.trim() &&
            previousTip.category === category.trim() &&
            previousTip.content === content.trim()
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "No changes were made"
            });
        }

        const updatedResult = await client.query(
            `UPDATE safety_tips
             SET title = $1,
                 category = $2,
                 content = $3,
                 updated_by = $4,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING *`,
            [
                title.trim(),
                category.trim(),
                content.trim(),
                admin.id,
                id
            ]
        );

        const updatedTip = updatedResult.rows[0];

        // Record modification in audit log
        await client.query(
            `INSERT INTO safety_tip_logs (
                admin_id,
                admin_name,
                safety_tip_id,
                action,
                reason,
                previous_state,
                new_state
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                admin.id,
                admin.full_name,
                id,
                "UPDATE",
                reason.trim(),
                JSON.stringify(previousTip),
                JSON.stringify(updatedTip)
            ]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: "Safety tip updated successfully",
            safety_tip: updatedTip
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to update safety tip"
        });

    } finally {
        if (client) client.release();
    }
});

// ========================================
// REMOVE AND RESTORE SAFETY TIPS
// ========================================

async function changeSafetyTipStatus(req, res, remove) {

    const id = Number(req.params.id);
    const { reason } = req.body || {};

    if (!validId(id)) {
        return res.status(400).json({
            message: "Invalid safety tip ID"
        });
    }

    if (typeof reason !== "string" || !reason.trim()) {
        return res.status(400).json({
            message: "A valid reason is required"
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        const adminResult = await client.query(
            `SELECT id, full_name
             FROM users
             WHERE id = $1
             AND role = 'admin'
             AND is_suspended = false`,
            [req.user.id]
        );

        const admin = adminResult.rows[0];

        if (!admin) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                message: "Admin privileges required"
            });
        }

        const existingResult = await client.query(
            `SELECT * FROM safety_tips
             WHERE id = $1
             FOR UPDATE`,
            [id]
        );

        if (existingResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Safety tip not found"
            });
        }

        const previousTip = existingResult.rows[0];

        // Prevent duplicate actions
        if (previousTip.is_deleted === remove) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: remove
                    ? "Safety tip is already removed"
                    : "Safety tip is already active"
            });
        }

        let updatedResult;

        if (remove) {

            // Soft delete safety tip
            updatedResult = await client.query(
                `UPDATE safety_tips
                 SET is_deleted = true,
                     deleted_by = $1,
                     deleted_at = CURRENT_TIMESTAMP,
                     deletion_reason = $2
                 WHERE id = $3
                 RETURNING *`,
                [admin.id, reason.trim(), id]
            );

        } else {

            // Restore safety tip
            updatedResult = await client.query(
                `UPDATE safety_tips
                 SET is_deleted = false
                 WHERE id = $1
                 RETURNING *`,
                [id]
            );
        }

        const updatedTip = updatedResult.rows[0];

        // Record administrative action
        await client.query(
            `INSERT INTO safety_tip_logs (
                admin_id,
                admin_name,
                safety_tip_id,
                action,
                reason,
                previous_state,
                new_state
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                admin.id,
                admin.full_name,
                id,
                remove ? "REMOVE" : "RESTORE",
                reason.trim(),
                JSON.stringify(previousTip),
                JSON.stringify(updatedTip)
            ]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: remove
                ? "Safety tip removed successfully"
                : "Safety tip restored successfully",
            safety_tip: updatedTip
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to change safety tip status"
        });

    } finally {
        if (client) client.release();
    }
}

// Remove safety tip
router.patch("/safety-tips/:id/remove", async (req, res) => {
    await changeSafetyTipStatus(req, res, true);
});

// Restore safety tip
router.patch("/safety-tips/:id/restore", async (req, res) => {
    await changeSafetyTipStatus(req, res, false);
});

// ========================================
// SAFETY TIP AUDIT LOGS
// ========================================

router.get("/safety-tip-logs", async (req, res) => {
    try {
        const { tip_id } = req.query;

        let query = `
            SELECT
                safety_tip_logs.*,
                safety_tips.title AS current_tip_title
            FROM safety_tip_logs
            LEFT JOIN safety_tips
                ON safety_tip_logs.safety_tip_id = safety_tips.id
        `;

        const values = [];

        // Filter logs by safety tip ID
        if (tip_id !== undefined) {

            if (
                typeof tip_id !== "string" ||
                !/^[1-9]\d*$/.test(tip_id) ||
                !validId(Number(tip_id))
            ) {
                return res.status(400).json({
                    message: "Invalid safety tip ID"
                });
            }

            values.push(Number(tip_id));

            query += `
                WHERE safety_tip_logs.safety_tip_id = $1
            `;
        }

        query += `
            ORDER BY safety_tip_logs.created_at DESC,
                     safety_tip_logs.id DESC
        `;

        const result = await pool.query(query, values);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve safety tip logs"
        });
    }
});



// ========================================
// USER MANAGEMENT AUDIT LOGS
// ========================================

router.get("/user-management-logs", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id,
                admin_id,
                admin_name,
                target_user_id,
                target_user_name,
                action,
                reason,
                created_at
            FROM user_management_logs
            ORDER BY created_at DESC, id DESC
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve user management logs"
        });
    }
});

module.exports = router;