const fs = require("fs");
const path = require("path");
const knex = require("knex");

const envPath = path.resolve(process.cwd(), ".env");
console.log(envPath)
require("dotenv").config({ path: envPath });

const dbConfig = {
    client: "pg",
    connection: {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || "xrumersearch",
        user: process.env.DB_USER || "postgres",
        password: process.env.DB_PASSWORD || "postgres",
    },
    pool: {
        min: 2,
        max: 10,
    },
    migrations: {
        directory: path.resolve(__dirname, "migrations"),
    },
};

const db = knex(dbConfig);

const MIGRATIONS_TABLE = "schema_migrations";
let migrationsPromise = null;

async function ensureMigrationsTable() {
    const exists = await db.schema.hasTable(MIGRATIONS_TABLE);
    if (exists) return;

    await db.schema.createTable(MIGRATIONS_TABLE, (table) => {
        table.increments("id").primary();
        table.text("name").notNullable().unique();
        table.timestamp("applied_at", { useTz: true }).notNullable().defaultTo(db.fn.now());
    });
}

async function getAppliedMigrations() {
    await ensureMigrationsTable();
    const rows = await db(MIGRATIONS_TABLE).select("name");
    return new Set(rows.map((row) => row.name));
}

async function applySqlMigration(fileName) {
    const filePath = path.join(dbConfig.migrations.directory, fileName);
    const sql = await fs.promises.readFile(filePath, "utf8");
    if (!sql.trim()) return;
    await db.raw(sql);
    await db(MIGRATIONS_TABLE).insert({ name: fileName });
}

async function runMigrations() {
    const applied = await getAppliedMigrations();
    const files = (await fs.promises.readdir(dbConfig.migrations.directory))
        .filter((name) => name.endsWith(".sql"))
        .sort();

    for (const file of files) {
        if (applied.has(file)) continue;
        await applySqlMigration(file);
    }
}

function initDb() {
    if (!migrationsPromise) {
        migrationsPromise = runMigrations();
    }
    return migrationsPromise;
}

module.exports = {
    db,
    dbConfig,
    initDb,
};
