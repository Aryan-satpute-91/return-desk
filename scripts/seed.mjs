import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
import { databasePoolConfig } from "../src/lib/db-config.mjs";

loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required. Copy .env.example to .env.local and set it first.");
  process.exit(1);
}

const pool = new Pool(databasePoolConfig(process.env.DATABASE_URL, { max: 1 }));
const statuses = [
  ...Array(8).fill("Open"),
  ...Array(8).fill("In Review"),
  ...Array(6).fill("Approved"),
  ...Array(4).fill("Rejected"),
  ...Array(4).fill("Completed"),
];
const reasons = ["Damaged", "Wrong Item", "Size Issue", "Not As Described", "Changed Mind"];
const resolutions = ["Refund", "Replacement", "Store Credit"];

const customers = [
  "Maya Bennett", "Elliot Morgan", "Avery Brooks", "Sofia Patel", "Jordan Lee",
  "Nora James", "Theo Martin", "Priya Shah", "Sam Rivera", "Amara Cole",
  "Riley Chen", "Luca Wright", "Ivy Turner", "Noah Kim", "Zara Adams",
  "Milo Clark", "Leah Scott", "Owen Reed", "Asha Evans", "Kai Mitchell",
  "Ruby Young", "Ezra Green", "Anya Baker", "Finn Cooper", "Mina Price",
  "Arlo Hughes", "Tara Bell", "Eden Ward", "Jude Flores", "Nina Ross",
];
const items = [
  "Canvas Weekender", "Everyday Backpack", "Studio Water Bottle", "Merino Travel Set", "Linen Overshirt",
  "Everyday Sneakers", "Compact Umbrella", "Leather Card Case", "Insulated Lunch Tote", "Soft Knit Throw",
];
const noteBodies = [
  "Customer contacted support through the shared inbox. Details confirmed against the order.",
  "Photos requested so the team can review the item condition.",
  "Order and item details checked with the fulfillment record.",
  "Customer has been updated on the review timeline.",
  "Resolution details confirmed with the customer.",
];

try {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("SELECT count(*)::int AS total FROM return_requests");
    if (rows[0].total > 0) {
      await client.query("ROLLBACK");
      console.log("Seed skipped: return_requests already contains data.");
      process.exitCode = 0;
    } else {
      const requestIds = [];
      for (let i = 0; i < statuses.length; i += 1) {
        const status = statuses[i];
        const resolution = ["Approved", "Completed"].includes(status)
          ? resolutions[i % resolutions.length]
          : null;
        const refundAmount = resolution === "Refund" ? (24.5 + i * 3.25).toFixed(2) : null;
        const createdAt = new Date(Date.now() - (i + 1) * 19 * 60 * 60 * 1000);
        const result = await client.query(
          `INSERT INTO return_requests (
            customer_name, customer_email, customer_phone, order_number, item_name,
            quantity, reason, status, resolution, refund_amount, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          RETURNING id::text AS id, reference`,
          [
            customers[i],
            `customer${String(i + 1).padStart(2, "0")}@example.test`,
            i % 3 === 0 ? `+1 555 010 ${String(i + 1).padStart(4, "0")}` : null,
            `ORD-${String(8400 + i).padStart(6, "0")}`,
            items[i % items.length],
            (i % 3) + 1,
            reasons[i % reasons.length],
            status,
            resolution,
            refundAmount,
            createdAt,
          ],
        );
        requestIds.push(result.rows[0]);
      }

      for (let i = 0; i < requestIds.length; i += 3) {
        await client.query(
          "INSERT INTO request_notes (request_id, body, created_at) VALUES ($1, $2, $3)",
          [requestIds[i].id, noteBodies[(i / 3) % noteBodies.length], new Date(Date.now() - i * 60 * 60 * 1000)],
        );
      }

      await client.query("COMMIT");
      console.log(`Seeded ${requestIds.length} requests across all statuses and reasons.`);
    }
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} catch (error) {
  console.error("Database seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
