
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const pool = require("./db");

const authRoutes = require("./routes/auth");
const authenticateUser = require("./middleware/auth");
const profileRoutes = require("./routes/profile");
const outageRoutes = require("./routes/outages");
const safetyRoutes = require("./routes/safety");
const adminRoutes = require("./routes/admin");

const app = express();
const PORT = process.env.PORT || 5000;

app.disable("x-powered-by");

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:4173",
    ...(process.env.FRONTEND_URL || "")
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean)
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/outages", outageRoutes);
app.use("/api/safety-tips", safetyRoutes);
app.use("/api/admin", adminRoutes);

app.get("/", (req, res) => {
    res.send("GridWatch GH API is running");
});

app.get("/test-db", async (req, res) => {
    try {
        await pool.query("SELECT 1");

        res.json({
            message: "Database connected successfully"
        });
    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

app.get("/api/protected", authenticateUser, (req, res) => {
    res.json({
        message: "Access granted",
        user: req.user
    });
});

app.use((req, res) => {
    res.status(404).json({
        message: "Endpoint not found"
    });
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`GridWatch server running on port ${PORT}`);
});
