
const express = require("express");
const pool = require("../db");
const authenticateUser = require("../middleware/auth");

const router = express.Router();

function validId(id) {
    return Number.isSafeInteger(id)
        && id > 0
        && id <= 2147483647;
}

// Retrieve public safety tips
router.get("/", async (req, res) => {
    try {
        const { category } = req.query;

        let query = `
            SELECT
                id,
                title,
                category,
                content,
                created_at,
                updated_at
            FROM safety_tips
            WHERE is_deleted = false
        `;

        const values = [];

        if (category) {
            if (typeof category !== "string") {
                return res.status(400).json({
                    message: "Invalid category"
                });
            }

            values.push(category.trim());

            query += `
                AND LOWER(category) = LOWER($1)
            `;
        }

        query += " ORDER BY created_at DESC, id DESC";

        const result = await pool.query(query, values);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve safety tips"
        });
    }
});

// Retrieve the current user's bookmarks
router.get("/bookmarks", authenticateUser, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                safety_tips.id,
                safety_tips.title,
                safety_tips.category,
                safety_tips.content,
                safety_tips.created_at,
                safety_tips.updated_at,
                bookmarks.created_at AS bookmarked_at
            FROM bookmarks
            JOIN safety_tips
                ON bookmarks.tip_id = safety_tips.id
            WHERE bookmarks.user_id = $1
                AND safety_tips.is_deleted = false
            ORDER BY bookmarks.created_at DESC`,
            [req.user.id]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to retrieve bookmarks"
        });
    }
});

// Bookmark a safety tip
router.post("/bookmarks/:id", authenticateUser, async (req, res) => {
    try {
        const tipId = Number(req.params.id);

        if (!validId(tipId)) {
            return res.status(400).json({
                message: "Invalid safety tip ID"
            });
        }

        const tip = await pool.query(
            `SELECT id
             FROM safety_tips
             WHERE id = $1
                AND is_deleted = false`,
            [tipId]
        );

        if (tip.rows.length === 0) {
            return res.status(404).json({
                message: "Safety tip not found"
            });
        }

        const result = await pool.query(
            `INSERT INTO bookmarks (user_id, tip_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, tip_id)
             DO NOTHING
             RETURNING id`,
            [req.user.id, tipId]
        );

        if (result.rows.length === 0) {
            return res.status(200).json({
                message: "Safety tip already saved",
                bookmarked: true
            });
        }

        res.status(201).json({
            message: "Safety tip saved successfully",
            bookmarked: true
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to save safety tip"
        });
    }
});

// Remove a bookmark
router.delete("/bookmarks/:id", authenticateUser, async (req, res) => {
    try {
        const tipId = Number(req.params.id);

        if (!validId(tipId)) {
            return res.status(400).json({
                message: "Invalid safety tip ID"
            });
        }

        await pool.query(
            `DELETE FROM bookmarks
             WHERE user_id = $1
                AND tip_id = $2`,
            [req.user.id, tipId]
        );

        res.status(200).json({
            message: "Bookmark removed successfully",
            bookmarked: false
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to remove bookmark"
        });
    }
});

module.exports = router;
