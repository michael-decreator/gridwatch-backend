
const express = require("express");
const pool = require("../db");
const authenticateUser = require("../middleware/auth");

const router = express.Router();

const validStatuses = [
    "Power On",
    "Outage",
    "Low Voltage"
];

const publicFields = `
    outage_reports.id,
    outage_reports.user_id,
    outage_reports.area,
    outage_reports.status,
    outage_reports.estimated_duration,
    outage_reports.notes,
    outage_reports.is_verified,
    outage_reports.created_at
`;

function validId(id) {
    return Number.isSafeInteger(id) &&
        id > 0 && id <= 2147483647;
}

// Validate pagination numbers
function validPositiveInteger(value) {
    return typeof value === "string" &&
        /^[1-9]\d*$/.test(value) &&
        Number.isSafeInteger(Number(value));
}

// Create an outage report
router.post("/", authenticateUser, async (req, res) => {
    try {
        const {
            area,
            status,
            estimated_duration,
            notes
        } = req.body;

        if (
            typeof area !== "string" ||
            !area.trim() ||
            !validStatuses.includes(status)
        ) {
            return res.status(400).json({
                message: "Valid area and status are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO outage_reports
            (user_id, area, status, estimated_duration, notes)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING ${publicFields}`,
            [
                req.user.id,
                area.trim(),
                status,
                estimated_duration,
                notes
            ]
        );

        res.status(201).json({
            message: "Outage report created successfully",
            report: result.rows[0]
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to create outage report"
        });
    }
});

// View, search, filter and paginate active reports
router.get("/", async (req, res) => {
    let client;

    try {
        const {
            area,
            status,
            search,
            verified,
            dateRange,
            startDate,
            endDate,
            sort = "newest",
            page,
            limit
        } = req.query;

        const sorts = new Map([
            [
                "newest",
                "outage_reports.created_at DESC, outage_reports.id DESC"
            ],
            [
                "oldest",
                "outage_reports.created_at ASC, outage_reports.id ASC"
            ],
            [
                "confirmed",
                "confirmation_count DESC, outage_reports.created_at DESC, outage_reports.id DESC"
            ],
            [
                "area",
                "LOWER(outage_reports.area) ASC, outage_reports.id ASC"
            ]
        ]);

        const ranges = new Map([
            [
                "today",
                "date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')"
            ],
            [
                "24hours",
                "(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '24 hours'"
            ],
            [
                "7days",
                "(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '7 days'"
            ],
            [
                "30days",
                "(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '30 days'"
            ]
        ]);

        // Validate custom dates
        const validDate = value => {
            if (
                typeof value !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
                value.startsWith("0000")
            ) {
                return false;
            }

            const d = new Date(value + "T00:00:00Z");

            return !Number.isNaN(d.getTime()) &&
                d.toISOString().slice(0, 10) === value;
        };

        // Validate search filters
        if (
            [area, search].some(
                v => v !== undefined &&
                    (typeof v !== "string" || v.length > 250)
            ) ||
            (status !== undefined &&
                !validStatuses.includes(status)) ||
            (verified !== undefined &&
                !["true", "false"].includes(verified)) ||
            !sorts.has(sort) ||
            (dateRange !== undefined &&
                !["all", "custom"].includes(dateRange) &&
                !ranges.has(dateRange)) ||
            (startDate !== undefined && !validDate(startDate)) ||
            (endDate !== undefined && !validDate(endDate)) ||
            (startDate && endDate && startDate > endDate) ||
            (dateRange === "custom" && !startDate && !endDate) ||
            (ranges.has(dateRange) && (startDate || endDate))
        ) {
            return res.status(400).json({
                message: "Invalid search filters"
            });
        }

        // Pagination is optional to preserve existing API behaviour
        const paginationEnabled =
            page !== undefined || limit !== undefined;

        let pageNumber = 1;
        let pageSize = 10;
        let offset = 0;

        if (paginationEnabled) {
            if (
                (page !== undefined &&
                    !validPositiveInteger(page)) ||
                (limit !== undefined &&
                    !validPositiveInteger(limit))
            ) {
                return res.status(400).json({
                    message: "Invalid pagination parameters"
                });
            }

            pageNumber = page === undefined
                ? 1
                : Number(page);

            pageSize = limit === undefined
                ? 10
                : Number(limit);

            if (pageSize > 100) {
                return res.status(400).json({
                    message: "Page size cannot exceed 100 reports"
                });
            }

            offset = (pageNumber - 1) * pageSize;

            if (
                !Number.isSafeInteger(offset) ||
                offset > 2147483647
            ) {
                return res.status(400).json({
                    message: "Requested page is too large"
                });
            }
        }

        const values = [];

        const bind = value => {
            values.push(value);
            return `$${values.length}`;
        };

        const conditions = [
            "outage_reports.is_deleted = false"
        ];

        // Treat wildcard characters literally
        const pattern = value =>
            `%${value.trim().replace(/[!%_]/g, c => "!" + c)}%`;

        // Filter by community
        if (area && area.trim()) {
            conditions.push(
                `outage_reports.area ILIKE ${bind(pattern(area))} ESCAPE '!'`
            );
        }

        // Filter by electricity status
        if (status) {
            conditions.push(
                `outage_reports.status = ${bind(status)}`
            );
        }

        // Filter by verification status
        if (verified !== undefined) {
            conditions.push(
                `outage_reports.is_verified = ${bind(verified === "true")}`
            );
        }

        // Search community, notes and report reference
        if (search && search.trim()) {
            const p = bind(pattern(search));

            conditions.push(`
                (
                    outage_reports.area ILIKE ${p} ESCAPE '!'
                    OR COALESCE(outage_reports.notes, '') ILIKE ${p} ESCAPE '!'
                    OR (
                        'GW-' || LPAD(
                            outage_reports.id::text,
                            GREATEST(
                                6,
                                LENGTH(outage_reports.id::text)
                            ),
                            '0'
                        )
                    ) ILIKE ${p} ESCAPE '!'
                    OR outage_reports.id::text = ${bind(search.trim())}
                )
            `);
        }

        // Filter by relative date range
        if (ranges.has(dateRange)) {
            conditions.push(
                `outage_reports.created_at >= ${ranges.get(dateRange)}`
            );
        }

        // Custom starting date
        if (startDate) {
            conditions.push(
                `outage_reports.created_at >= ${bind(startDate)}::date`
            );
        }

        // Custom ending date
        if (endDate) {
            conditions.push(
                `outage_reports.created_at < (
                    ${bind(endDate)}::date + INTERVAL '1 day'
                )`
            );
        }

        // Shared query conditions
        const whereClause = conditions.join(" AND ");

        const fromClause = `
            FROM outage_reports
            JOIN users
                ON outage_reports.user_id = users.id
            WHERE ${whereClause}
        `;

        // Main reports query
        const reportsQuery = `
            SELECT ${publicFields},
                users.full_name,
                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE confirmations.report_id = outage_reports.id
                ) AS confirmation_count
            ${fromClause}
            ORDER BY ${sorts.get(sort)}
        `;

        // Preserve the original array response
        // when pagination is not requested
        if (!paginationEnabled) {
            const result = await pool.query(
                reportsQuery,
                values
            );

            return res.status(200).json(result.rows);
        }

        // Use one consistent database snapshot
        // for the count and reports queries
        client = await pool.connect();

        await client.query(
            "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
        );

        // Count all matching reports
        const countResult = await client.query(
            `
            SELECT COUNT(*) AS total
            ${fromClause}
            `,
            values
        );

        const totalReports = Number(
            countResult.rows[0].total
        );

        const totalPages = Math.ceil(
            totalReports / pageSize
        );

        // Add pagination parameters
        const paginatedValues = [
            ...values,
            pageSize,
            offset
        ];

        const limitPosition = values.length + 1;
        const offsetPosition = values.length + 2;

        const paginatedQuery = `
            ${reportsQuery}
            LIMIT $${limitPosition}
            OFFSET $${offsetPosition}
        `;

        // Retrieve only the requested page
        const result = await client.query(
            paginatedQuery,
            paginatedValues
        );

        await client.query("COMMIT");

        // Return reports and pagination information
        res.status(200).json({
            reports: result.rows,
            pagination: {
                currentPage: pageNumber,
                pageSize: pageSize,
                totalReports: totalReports,
                totalPages: totalPages,
                returnedReports: result.rows.length,
                hasNextPage: pageNumber < totalPages,
                hasPreviousPage:
                    totalPages > 0 && pageNumber > 1
            }
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve outage reports"
        });

    } finally {
        if (client) client.release();
    }
});

// Retrieve reports belonging to the authenticated user
router.get("/my-reports", authenticateUser, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT ${publicFields},
                users.full_name,
                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE confirmations.report_id = outage_reports.id
                ) AS confirmation_count
             FROM outage_reports
             JOIN users
                ON outage_reports.user_id = users.id
             WHERE outage_reports.user_id = $1
             AND outage_reports.is_deleted = false
             ORDER BY outage_reports.created_at DESC`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve your reports"
        });
    }
});

// View a single active outage report
router.get("/:id", async (req, res) => {
    try {
        const reportId = Number(req.params.id);

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        const result = await pool.query(
            `SELECT ${publicFields}, users.full_name,
                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE confirmations.report_id = outage_reports.id
                ) AS confirmation_count
            FROM outage_reports
            JOIN users ON outage_reports.user_id = users.id
            WHERE outage_reports.id = $1
            AND outage_reports.is_deleted = false`,
            [reportId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Outage report not found"
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve outage report"
        });
    }
});

// Update an active outage report
router.put("/:id", authenticateUser, async (req, res) => {
    let client;

    try {
        const reportId = Number(req.params.id);

        const {
            area,
            status,
            estimated_duration,
            notes
        } = req.body;

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        if (
            typeof area !== "string" ||
            !area.trim() ||
            !validStatuses.includes(status)
        ) {
            return res.status(400).json({
                message: "Valid area and status are required"
            });
        }

        client = await pool.connect();
        await client.query("BEGIN");

        const result = await client.query(
            `UPDATE outage_reports
             SET area = $1,
                 status = $2,
                 estimated_duration = $3,
                 notes = $4,
                 is_verified = false
             WHERE id = $5
             AND user_id = $6
             AND is_deleted = false
             RETURNING ${publicFields}`,
            [
                area.trim(),
                status,
                estimated_duration,
                notes,
                reportId,
                req.user.id
            ]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Report not found or you do not own this report"
            });
        }

        // Clear confirmations belonging to the old report content
        await client.query(
            "DELETE FROM confirmations WHERE report_id = $1",
            [reportId]
        );

        await client.query("COMMIT");

        res.status(200).json({
            message: "Outage report updated successfully",
            report: result.rows[0]
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to update outage report"
        });

    } finally {
        if (client) client.release();
    }
});

// Delete own report using soft deletion
router.delete("/:id", authenticateUser, async (req, res) => {
    try {
        const reportId = Number(req.params.id);

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        const result = await pool.query(
            `UPDATE outage_reports
             SET is_deleted = true,
                 is_verified = false,
                 deleted_by = $1,
                 deleted_at = CURRENT_TIMESTAMP,
                 deletion_reason = 'Removed by report owner'
             WHERE id = $2
             AND user_id = $1
             AND is_deleted = false
             RETURNING id`,
            [req.user.id, reportId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Report not found or you do not own this report"
            });
        }

        res.status(200).json({
            message: "Outage report deleted successfully"
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to delete outage report"
        });
    }
});

// Confirm an active outage report
router.post("/:id/confirm", authenticateUser, async (req, res) => {
    let client;

    try {
        const reportId = Number(req.params.id);
        const userId = req.user.id;

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        client = await pool.connect();
        await client.query("BEGIN");

        const report = await client.query(
            `SELECT user_id
             FROM outage_reports
             WHERE id = $1
             AND is_deleted = false
             FOR UPDATE`,
            [reportId]
        );

        if (report.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Outage report not found"
            });
        }

        if (Number(report.rows[0].user_id) === Number(userId)) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "You cannot confirm your own report"
            });
        }

        const result = await client.query(
            `INSERT INTO confirmations (user_id, report_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, report_id) DO NOTHING
             RETURNING id`,
            [userId, reportId]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                message: "You have already confirmed this report"
            });
        }

        await client.query("COMMIT");

        res.status(201).json({
            message: "Outage report confirmed successfully"
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to confirm outage report"
        });

    } finally {
        if (client) client.release();
    }
});

// Check whether the current user has confirmed a report
router.get("/:id/confirmation-status", authenticateUser, async (req, res) => {
    try {
        const reportId = Number(req.params.id);
        const userId = req.user.id;

        if (!validId(reportId)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        const result = await pool.query(
            `SELECT
                outage_reports.id,
                outage_reports.user_id,
                EXISTS (
                    SELECT 1
                    FROM confirmations
                    WHERE report_id = outage_reports.id
                    AND user_id = $2
                ) AS has_confirmed,
                (
                    SELECT COUNT(*)::int
                    FROM confirmations
                    WHERE report_id = outage_reports.id
                ) AS confirmation_count
             FROM outage_reports
             WHERE outage_reports.id = $1
             AND outage_reports.is_deleted = false`,
            [reportId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Outage report not found"
            });
        }

        const report = result.rows[0];

        const isOwner =
            Number(report.user_id) === Number(userId);

        res.status(200).json({
            report_id: report.id,
            is_owner: isOwner,
            has_confirmed: report.has_confirmed,
            confirmation_count: report.confirmation_count,
            can_confirm: !isOwner && !report.has_confirmed
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve confirmation status"
        });
    }
});

module.exports = router;
