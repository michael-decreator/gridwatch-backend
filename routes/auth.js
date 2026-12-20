const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../db");

const router = express.Router();

// ========================================
// USER REGISTRATION
// ========================================

router.post("/register", async (req, res) => {
    try {
        const {
            full_name,
            email,
            password,
            city,
            neighborhood,
            backup_setup
        } = req.body;

        // Validate required fields
        if (
            typeof full_name !== "string" ||
            typeof email !== "string" ||
            !full_name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Please fill in all required fields"
            });
        }

        // Validate password
        if (
            typeof password !== "string" ||
            password.length < 8
        ) {
            return res.status(400).json({
                message: "Password must be at least 8 characters"
            });
        }

        const userEmail = email.trim().toLowerCase();

        // Check whether the email is already registered
        const existingUser = await pool.query(
            "SELECT id FROM users WHERE email = $1",
            [userEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create the new user
        await pool.query(
            `INSERT INTO users
            (
                full_name,
                email,
                password_hash,
                city,
                neighborhood,
                backup_setup
            )
            VALUES ($1, $2, $3, $4, $5, $6)`,
            [
                full_name.trim(),
                userEmail,
                hashedPassword,
                city,
                neighborhood,
                backup_setup
            ]
        );

        res.status(201).json({
            message: "Registration successful"
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Registration failed"
        });
    }
});

// ========================================
// USER LOGIN
// ========================================

router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validate login details
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Retrieve user information
        const result = await pool.query(
            `SELECT
                id,
                full_name,
                email,
                password_hash,
                role,
                is_suspended
            FROM users
            WHERE email = $1`,
            [email.trim().toLowerCase()]
        );

        // Check whether the user exists
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        // Verify password
        const validPassword = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!validPassword) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Prevent suspended users from logging in
        if (user.is_suspended) {
            return res.status(403).json({
                message: "Your account has been suspended. Please contact support.",
                code: "ACCOUNT_SUSPENDED"
            });
        }

        // Generate JWT authentication token
        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "24h"
            }
        );

        // Return successful login response
        res.status(200).json({
            message: "Login successful",
            token: token,
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Login failed"
        });
    }
});

module.exports = router;