require("dotenv").config();

const express = require("express");
const path = require("path");
const { randomUUID } = require("crypto");
const { Pool } = require("pg");

const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const publicHost = process.env.PUBLIC_HOST || host;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL 환경 변수가 필요합니다. .env.example을 참고하세요.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

function normalizeRecord(body = {}) {
  const isNameOnlyObject =
    body &&
    typeof body === "object" &&
    Object.keys(body).length === 1 &&
    Object.hasOwn(body, "name");
  const name = String(body.name || "").trim();

  return {
    // Legacy name-only objects use their name as a stable, readable identifier.
    id: body.id || (isNameOnlyObject && name ? name : randomUUID()),
    mallName: String(body.mallName || name).trim(),
    mallScript: String(body.mallScript || "").trim(),
    mallUrl: String(body.mallUrl || "").trim(),
    manager: String(body.manager || "").trim(),
    mallManager: String(body.mallManager || "").trim(),
    apiLocation: String(body.apiLocation || "").trim(),
    adminUrl: String(body.adminUrl || "").trim(),
    loginAuth: String(body.loginAuth || ""),
    optionDelete: String(body.optionDelete || ""),
    optionAdd: String(body.optionAdd || ""),
    optionExtraPrice: String(body.optionExtraPrice || ""),
    features: body.features && typeof body.features === "object" ? body.features : {},
  };
}

function toRecord(row) {
  return {
    id: row.id,
    mallName: row.mall_name,
    mallScript: row.mall_script,
    mallUrl: row.mall_url,
    manager: row.manager,
    mallManager: row.mall_manager,
    apiLocation: row.api_location,
    adminUrl: row.admin_url,
    loginAuth: row.login_auth,
    optionDelete: row.option_delete,
    optionAdd: row.option_add,
    optionExtraPrice: row.option_extra_price,
    features: row.features,
    updatedAt: row.updated_at,
  };
}

const columns = `
  id, mall_name, mall_script, mall_url, manager, mall_manager, api_location, admin_url, login_auth,
  option_delete, option_add, option_extra_price, features, updated_at`;

app.get("/api/records", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${columns} FROM mall_records ORDER BY updated_at DESC`);
    res.json(rows.map(toRecord));
  } catch (error) {
    next(error);
  }
});

app.post("/api/records", async (req, res, next) => {
  try {
    const record = normalizeRecord(req.body);
    if (!record.mallName) return res.status(400).json({ message: "쇼핑몰명은 필수입니다." });

    const values = [
      record.id, record.mallName, record.mallScript, record.mallUrl, record.manager,
      record.mallManager, record.apiLocation, record.adminUrl, record.loginAuth,
      record.optionDelete, record.optionAdd, record.optionExtraPrice,
      JSON.stringify(record.features),
    ];
    const { rows } = await pool.query(
      `INSERT INTO mall_records (
        id, mall_name, mall_script, mall_url, manager, mall_manager, api_location, admin_url, login_auth,
        option_delete, option_add, option_extra_price, features
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)
      RETURNING ${columns}`,
      values,
    );
    res.status(201).json(toRecord(rows[0]));
  } catch (error) {
    next(error);
  }
});

app.put("/api/records/:id", async (req, res, next) => {
  try {
    const record = normalizeRecord({ ...req.body, id: req.params.id });
    if (!record.mallName) return res.status(400).json({ message: "쇼핑몰명은 필수입니다." });

    const values = [
      record.id, record.mallName, record.mallScript, record.mallUrl, record.manager,
      record.mallManager, record.apiLocation, record.adminUrl, record.loginAuth,
      record.optionDelete, record.optionAdd, record.optionExtraPrice,
      JSON.stringify(record.features),
    ];
    const { rows } = await pool.query(
      `UPDATE mall_records SET
        mall_name=$2, mall_script=$3, mall_url=$4, manager=$5, mall_manager=$6,
        api_location=$7, admin_url=$8, login_auth=$9, option_delete=$10,
        option_add=$11, option_extra_price=$12, features=$13::jsonb,
        updated_at=NOW()
       WHERE id=$1 RETURNING ${columns}`,
      values,
    );
    if (!rows[0]) return res.status(404).json({ message: "항목을 찾을 수 없습니다." });
    res.json(toRecord(rows[0]));
  } catch (error) {
    next(error);
  }
});

app.delete("/api/records/:id", async (req, res, next) => {
  try {
    const result = await pool.query("DELETE FROM mall_records WHERE id=$1", [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: "항목을 찾을 수 없습니다." });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: "데이터베이스 처리 중 오류가 발생했습니다." });
});

pool.query("SELECT 1")
  .then(() => {
    const server = app.listen(port, host, () => {
      const portSuffix = port === 80 ? "" : `:${port}`;
      console.log(`Server listening at http://${publicHost}${portSuffix}`);
    });

    server.on("error", (error) => {
      console.error(`Server start failed (${host}:${port}):`, error.message);
      process.exit(1);
    });
  })
  .catch((error) => {
    console.error("PostgreSQL 연결 실패:", error.message);
    process.exit(1);
  });
