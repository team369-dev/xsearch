const express = require("express");
const csvStringify = require("csv-stringify");
const { db, initDb } = require("./db/knex");

const app = express();
app.use(express.json({ limit: "2mb" }));

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  return next();
});

const TASK_FIELDS = [
  "id",
  "status",
  "total",
  "processed",
  "errors",
  "started_at",
  "paused_at",
  "stopped_at",
  "resumed_at",
  "current_file",
  "current_offset",
  "last_domain",
  "resume_token",
  "created_at",
  "updated_at",
];

function parseIntOrNull(value) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeSort(value, allowed, fallback) {
  if (!value) return fallback;
  const normalized = String(value).toLowerCase();
  return allowed.includes(normalized) ? normalized : fallback;
}

function buildDomainsFilter(query) {
  const filters = {};
  if (query.cms) filters.cms = query.cms;
  if (query.http_status) {
    const parsed = parseIntOrNull(query.http_status);
    if (parsed !== null) filters.http_status = parsed;
  }
  if (query.lang) filters.lang = query.lang;
  if (query.is_forum !== undefined) {
    if (query.is_forum === "true" || query.is_forum === "1") filters.is_forum = true;
    if (query.is_forum === "false" || query.is_forum === "0") filters.is_forum = false;
  }
  return filters;
}

function applyFilters(queryBuilder, filters) {
  Object.entries(filters).forEach(([key, value]) => {
    queryBuilder.where(key, value);
  });
}

function applyCmsStatus(queryBuilder, cmsStatus) {
  if (!cmsStatus) return;
  const normalized = String(cmsStatus).toLowerCase();
  if (normalized === "defined") {
    queryBuilder.whereNotNull("cms");
  }
  if (normalized === "undefined") {
    queryBuilder.whereNull("cms");
  }
}

async function getCurrentTask() {
  const row = await db("tasks").select(TASK_FIELDS).orderBy("id", "desc").first();
  return row || null;
}

async function createTask() {
  const [row] = await db("tasks")
    .insert({ status: "running", started_at: db.fn.now() })
    .returning(TASK_FIELDS);
  return row;
}

async function updateTaskStatus(id, status, extra = {}) {
  const patch = {
    status,
    updated_at: db.fn.now(),
    ...extra,
  };
  const [row] = await db("tasks").where({ id }).update(patch).returning(TASK_FIELDS);
  return row || null;
}

app.get("/health", async (req, res, next) => {
  try {
    await initDb();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// Task management
app.post("/api/tasks/start", async (req, res, next) => {
  try {
    await initDb();
    const current = await getCurrentTask();
    if (current && current.status === "running") {
      return res.status(409).json({ error: "Task already running", task: current });
    }
    const task = await createTask();
    return res.status(201).json({ task });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/tasks/pause", async (req, res, next) => {
  try {
    const current = await getCurrentTask();
    if (!current) return res.status(404).json({ error: "Task not found" });
    if (current.status !== "running") {
      return res.status(409).json({ error: "Task not running", task: current });
    }
    const task = await updateTaskStatus(current.id, "paused", { paused_at: db.fn.now() });
    return res.json({ task });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/tasks/resume", async (req, res, next) => {
  try {
    const current = await getCurrentTask();
    if (!current) return res.status(404).json({ error: "Task not found" });
    if (current.status !== "paused") {
      return res.status(409).json({ error: "Task not paused", task: current });
    }
    const task = await updateTaskStatus(current.id, "running", { resumed_at: db.fn.now() });
    return res.json({ task });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/tasks/stop", async (req, res, next) => {
  try {
    const current = await getCurrentTask();
    if (!current) return res.status(404).json({ error: "Task not found" });
    if (current.status === "stopped") {
      return res.status(409).json({ error: "Task already stopped", task: current });
    }
    const task = await updateTaskStatus(current.id, "stopped", { stopped_at: db.fn.now() });
    return res.json({ task });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/tasks/status", async (req, res, next) => {
  try {
    const current = await getCurrentTask();
    return res.json({ task: current });
  } catch (error) {
    return next(error);
  }
});

// Statistics
app.get("/api/stats/summary", async (req, res, next) => {
  try {
    const [{ count: total }] = await db("domains").count("*");
    const [{ count: checked }] = await db("domains").whereNotNull("checked_at").count("*");
    const [{ count: success }] = await db("domains")
      .whereNotNull("checked_at")
      .whereNotNull("cms")
      .count("*");

    const totalNum = Number(total || 0);
    const checkedNum = Number(checked || 0);
    const successNum = Number(success || 0);

    return res.json({
      total: totalNum,
      checked: checkedNum,
      success: successNum,
      success_rate: checkedNum ? successNum / checkedNum : 0,
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/stats/cms", async (req, res, next) => {
  try {
    const rows = await db("domains")
      .select("cms")
      .count("*")
      .whereNotNull("cms")
      .groupBy("cms")
      .orderBy("count", "desc");
    return res.json({ items: rows });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/stats/lang", async (req, res, next) => {
  try {
    const rows = await db("domains")
      .select("lang")
      .count("*")
      .whereNotNull("lang")
      .groupBy("lang")
      .orderBy("count", "desc");
    return res.json({ items: rows });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/stats/forum", async (req, res, next) => {
  try {
    const rows = await db("domains")
      .select("is_forum")
      .count("*")
      .groupBy("is_forum");
    return res.json({ items: rows });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/stats/http-status", async (req, res, next) => {
  try {
    const rows = await db("domains")
      .select("http_status")
      .count("*")
      .whereNotNull("http_status")
      .groupBy("http_status")
      .orderBy("count", "desc");
    return res.json({ items: rows });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/domains/cms-options", async (req, res, next) => {
  try {
    const rows = await db("domains").distinct("cms").whereNotNull("cms").orderBy("cms", "asc");
    return res.json({ items: rows.map((row) => row.cms) });
  } catch (error) {
    return next(error);
  }
});

// Domains list
app.get("/api/domains", async (req, res, next) => {
  try {
    const page = Math.max(parseIntOrNull(req.query.page) || 1, 1);
    const pageSize = Math.min(Math.max(parseIntOrNull(req.query.page_size) || 50, 1), 500);
    const sortBy = normalizeSort(req.query.sort_by, ["checked_at", "domain"], "checked_at");
    const sortOrder = normalizeSort(req.query.sort_order, ["asc", "desc"], "desc");

    const filters = buildDomainsFilter(req.query);
    const cmsStatus = req.query.cms_status;

    const baseQuery = db("domains").select(
      "domain",
      "http_status",
      "lang",
      "cms",
      "is_forum",
      "checked_at"
    );
    applyFilters(baseQuery, filters);
    applyCmsStatus(baseQuery, cmsStatus);

    const [{ count }] = await db("domains")
      .modify((builder) => applyFilters(builder, filters))
      .modify((builder) => applyCmsStatus(builder, cmsStatus))
      .count("*");

    const items = await baseQuery
      .orderBy(sortBy, sortOrder)
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    return res.json({
      page,
      page_size: pageSize,
      total: Number(count || 0),
      items,
    });
  } catch (error) {
    return next(error);
  }
});

// CSV export
app.get("/api/domains/export", async (req, res, next) => {
  try {
    const filters = buildDomainsFilter(req.query);
    const cmsStatus = req.query.cms_status;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=domains.csv");

    const stringifier = csvStringify.stringify({
      header: true,
      columns: ["domain", "http_status", "lang", "cms", "is_forum", "checked_at"],
    });

    const query = db("domains")
      .select("domain", "http_status", "lang", "cms", "is_forum", "checked_at")
      .modify((builder) => applyFilters(builder, filters))
      .modify((builder) => applyCmsStatus(builder, cmsStatus))
      .orderBy("domain", "asc")
      .stream();

    query.on("error", next);
    stringifier.on("error", next);

    stringifier.pipe(res);
    query.on("data", (row) => stringifier.write(row));
    query.on("end", () => stringifier.end());
  } catch (error) {
    return next(error);
  }
});

// Logs
app.get("/api/logs", async (req, res, next) => {
  try {
    const taskId = parseIntOrNull(req.query.task_id);
    if (!taskId) return res.status(400).json({ error: "task_id is required" });

    const page = Math.max(parseIntOrNull(req.query.page) || 1, 1);
    const pageSize = Math.min(Math.max(parseIntOrNull(req.query.page_size) || 50, 1), 500);

    const baseQuery = db("task_logs").select("id", "task_id", "level", "message", "created_at").where({ task_id: taskId });

    const [{ count }] = await db("task_logs").where({ task_id: taskId }).count("*");

    const items = await baseQuery
      .orderBy("created_at", "desc")
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    return res.json({
      page,
      page_size: pageSize,
      total: Number(count || 0),
      items,
    });
  } catch (error) {
    return next(error);
  }
});

// Error handler
app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: "Internal Server Error" });
});

module.exports = app;
