
require("dotenv").config();

const bcrypt = require("bcrypt");
const pool = require("./db");

async function seedDatabase() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Only populate an empty database.
    const existing = await client.query(
      "SELECT COUNT(*)::int AS total FROM users"
    );

    if (existing.rows[0].total > 0) {
      throw new Error(
        "Seed cancelled: this database already contains users."
      );
    }

    console.log("Creating demonstration data...");

    const password = process.env.DEMO_PASSWORD;

    if (!password || password.length < 12) {
      throw new Error(
        "Set DEMO_PASSWORD to at least 12 characters."
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Create demonstration users

    const users = [
      [
        "GridWatch Administrator",
        "admin@gridwatch.example",
        "Accra",
        "Accra Central",
        "Generator",
        "admin"
      ],
      [
        "Daniel Mensah",
        "daniel@gridwatch.example",
        "Accra",
        "Weija",
        "Solar",
        "user"
      ],
      [
        "Sarah Asante",
        "sarah@gridwatch.example",
        "Accra",
        "Madina",
        "None",
        "user"
      ],
      [
        "David Owusu",
        "david@gridwatch.example",
        "Kumasi",
        "Asokwa",
        "Inverter",
        "user"
      ]
    ];

    const userIds = [];

    for (const user of users) {
      const result = await client.query(
        `INSERT INTO users
        (
          full_name,
          email,
          city,
          neighborhood,
          backup_setup,
          role,
          password_hash
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        RETURNING id`,
        [...user, passwordHash]
      );

      userIds.push(result.rows[0].id);
    }

    const [admin, daniel, sarah, david] = userIds;

    // Create fictional electricity reports

    const reports = [
      [daniel, "Weija", "Outage", "2 hours",
        "Demonstration report: community power interruption.", true],

      [sarah, "Madina", "Power On", null,
        "Demonstration report: electricity restored.", true],

      [david, "Asokwa", "Low Voltage", "1 hour",
        "Demonstration report: unstable electricity supply.", false],

      [daniel, "New Bortianor", "Outage", "Unknown",
        "Demonstration report: electricity unavailable.", false],

      [sarah, "Adenta", "Power On", null,
        "Demonstration report: normal electricity supply.", true],

      [david, "Ahodwo", "Outage", "3 hours",
        "Demonstration report: local power interruption.", false],

      [daniel, "Kasoa", "Low Voltage", "Unknown",
        "Demonstration report: voltage fluctuations.", false],

      [sarah, "East Legon", "Power On", null,
        "Demonstration report: electricity available.", true],

      [david, "Bantama", "Outage", "1 hour",
        "Demonstration report: temporary interruption.", false],

      [daniel, "Dansoman", "Power On", null,
        "Demonstration report: normal electricity supply.", false]
    ];

    const reportIds = [];

    for (let i = 0; i < reports.length; i++) {
      const result = await client.query(
        `INSERT INTO outage_reports
        (
          user_id,
          area,
          status,
          estimated_duration,
          notes,
          is_verified,
          created_at
        )
        VALUES (
          $1,$2,$3,$4,$5,$6,
          NOW() - ($7::int * INTERVAL '1 hour')
        )
        RETURNING id`,
        [...reports[i], i * 3]
      );

      reportIds.push(result.rows[0].id);
    }

    // Create community confirmations

    const confirmations = [
      [sarah, reportIds[0]],
      [david, reportIds[0]],
      [daniel, reportIds[1]],
      [david, reportIds[1]],
      [sarah, reportIds[2]],
      [david, reportIds[3]],
      [daniel, reportIds[4]],
      [sarah, reportIds[5]]
    ];

    for (const confirmation of confirmations) {
      await client.query(
        `INSERT INTO confirmations
        (user_id, report_id)
        VALUES ($1,$2)`,
        confirmation
      );
    }

    // Create electrical safety tips

    const tips = [
      [
        "Protect your electronic devices",
        "General Safety",
        "Use suitable surge protection and follow manufacturer safety guidance."
      ],
      [
        "Stay away from fallen power lines",
        "Emergency Safety",
        "Keep a safe distance from fallen electrical cables and contact the electricity provider."
      ],
      [
        "Prepare for power interruptions",
        "Power Outages",
        "Keep a charged phone, flashlight and emergency contact information available."
      ],
      [
        "Avoid overloaded sockets",
        "Home Safety",
        "Follow electrical equipment ratings and consult a qualified electrician when necessary."
      ],
      [
        "Keep electrical equipment dry",
        "Home Safety",
        "Keep electrical appliances away from water and wet surfaces."
      ],
      [
        "Report electrical faults",
        "Emergency Safety",
        "Contact your electricity provider or a qualified electrician when you notice electrical faults."
      ]
    ];

    const tipIds = [];

    for (const tip of tips) {
      const result = await client.query(
        `INSERT INTO safety_tips
        (title, category, content, created_by)
        VALUES ($1,$2,$3,$4)
        RETURNING id`,
        [...tip, admin]
      );

      tipIds.push(result.rows[0].id);
    }

    // Create safety bookmarks

    const bookmarks = [
      [daniel, tipIds[0]],
      [daniel, tipIds[2]],
      [sarah, tipIds[1]],
      [david, tipIds[3]]
    ];

    for (const bookmark of bookmarks) {
      await client.query(
        `INSERT INTO bookmarks
        (user_id, tip_id)
        VALUES ($1,$2)`,
        bookmark
      );
    }

    await client.query("COMMIT");

    console.log("-------------------------------");
    console.log("Database seeded successfully!");
    console.log("4 demonstration accounts");
    console.log("10 electricity reports");
    console.log("8 confirmations");
    console.log("6 safety tips");
    console.log("4 bookmarks");
    console.log("-------------------------------");
    console.log("Admin: admin@gridwatch.example");
    console.log("User: daniel@gridwatch.example");
    console.log("User: sarah@gridwatch.example");
    console.log("User: david@gridwatch.example");

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Seed failed:", error.message);
    process.exitCode = 1;

  } finally {
    client.release();
    await pool.end();
  }
}

seedDatabase().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
