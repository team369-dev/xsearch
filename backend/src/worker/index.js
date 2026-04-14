const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const { HttpProxyAgent } = require("http-proxy-agent");
const { HttpsProxyAgent } = require("https-proxy-agent");
const { db, initDb } = require("../db/knex");

const DEFAULT_CONFIG = {
  domainsDir: path.resolve(__dirname, "../../../domains"),
  proxyFile: path.resolve(__dirname, "../../../proxy.txt"),
  pollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS || 5000),
  batchInsertSize: Number(process.env.WORKER_BATCH_INSERT_SIZE || 500000),
  detectBatchSize: Number(process.env.WORKER_DETECT_BATCH_SIZE || 50),
  detectConcurrency: Number(process.env.WORKER_DETECT_CONCURRENCY || 10),
  requestTimeoutMs: Number(process.env.WORKER_REQUEST_TIMEOUT_MS || 3000),
  detectItemTimeoutMs: Number(process.env.WORKER_DETECT_ITEM_TIMEOUT_MS || 0),
  maxHtmlBytes: Number(process.env.WORKER_MAX_HTML_BYTES || 512 * 1024),
  userAgent: process.env.WORKER_USER_AGENT || "CMSDetectorBot/1.0",
  maxAttempts: Number(process.env.WORKER_MAX_ATTEMPTS || 1),
  statusCheckInterval: Number(process.env.WORKER_STATUS_CHECK_INTERVAL || 100),
};

const MAX_BATCH_INSERT = Number(process.env.WORKER_MAX_BATCH_INSERT || 5000);

function normalizeBatchSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return MAX_BATCH_INSERT;
  return Math.min(size, MAX_BATCH_INSERT);
}

async function insertDomainsBatch(batch, config) {
  if (!batch.length) return;
  const batchSize = normalizeBatchSize(config.batchInsertSize);
  for (let i = 0; i < batch.length; i += batchSize) {
    const chunk = batch.slice(i, i + batchSize);
    await db("domains").insert(chunk).onConflict("domain").ignore();
  }
}

const CMS_SIGNATURES = [
  {
    name: "WordPress",
    isForum: false,
    html: ["wp-content", "wp-includes", "wp-json"],
    headers: ["x-powered-by: wordpress", "x-generator: wordpress"],
    meta: ["wordpress"],
  },
  {
    name: "Joomla",
    isForum: false,
    html: ["/components/com_", "Joomla!"],
    headers: ["x-powered-by: joomla"],
    meta: ["joomla"],
  },
  {
    name: "Drupal",
    isForum: false,
    html: ["sites/all", "Drupal.settings"],
    headers: ["x-generator: drupal"],
    meta: ["drupal"],
  },
  {
    name: "TYPO3",
    isForum: false,
    html: ["typo3temp", "typo3conf"],
    headers: ["x-powered-by: typo3"],
    meta: ["typo3"],
  },
  {
    name: "Magento",
    isForum: false,
    html: ["/skin/frontend/", "Magento"],
    headers: ["x-magento-vary"],
    meta: ["magento"],
  },
  {
    name: "PrestaShop",
    isForum: false,
    html: ["prestashop"],
    meta: ["prestashop"],
  },
  {
    name: "OpenCart",
    isForum: false,
    html: ["index.php?route=", "catalog/view/theme"],
    meta: ["opencart"],
  },
  {
    name: "Shopify",
    isForum: false,
    html: ["cdn.shopify.com", "Shopify"],
    headers: ["x-shopify-stage"],
  },
  {
    name: "Wix",
    isForum: false,
    html: ["wix.com", "X-Wix-Published-Version"],
    meta: ["wix"],
  },
  {
    name: "Squarespace",
    isForum: false,
    html: ["static1.squarespace.com", "squarespace"],
    meta: ["squarespace"],
  },
  {
    name: "Webflow",
    isForum: false,
    html: ["webflow"],
    meta: ["webflow"],
  },
  {
    name: "Ghost",
    isForum: false,
    html: ["ghost"],
    headers: ["x-ghost-cache"],
    meta: ["ghost"],
  },
  {
    name: "Strapi",
    isForum: false,
    headers: ["x-powered-by: strapi"],
    meta: ["strapi"],
  },
  {
    name: "Contentful",
    isForum: false,
    headers: ["x-contentful"],
    meta: ["contentful"],
  },
  {
    name: "Sanity",
    isForum: false,
    html: ["sanity.io"],
    meta: ["sanity"],
  },
  {
    name: "Umbraco",
    isForum: false,
    html: ["umbraco"],
    headers: ["x-umbraco"],
    meta: ["umbraco"],
  },
  {
    name: "OctoberCMS",
    isForum: false,
    html: ["october"],
    meta: ["octobercms"],
  },
  {
    name: "MODX",
    isForum: false,
    html: ["modx"],
    meta: ["modx"],
  },
  {
    name: "ExpressionEngine",
    isForum: false,
    html: ["exp:channel"],
    meta: ["expressionengine"],
  },
  {
    name: "Craft CMS",
    isForum: false,
    html: ["craftcms", "Craft CMS"],
    meta: ["craft"],
  },
  {
    name: "DLE",
    isForum: false,
    html: ["dle"],
    meta: ["data life engine", "datalife engine"],
  },
  {
    name: "phpBB",
    isForum: true,
    html: ["phpbb"],
    meta: ["phpbb"],
  },
  {
    name: "vBulletin",
    isForum: true,
    html: ["vbulletin"],
    meta: ["vbulletin"],
  },
  {
    name: "XenForo",
    isForum: true,
    html: ["xenforo"],
    meta: ["xenforo"],
  },
  {
    name: "Invision Community",
    isForum: true,
    html: ["invision"],
    meta: ["invision"],
  },
  {
    name: "Discourse",
    isForum: true,
    html: ["discourse"],
    headers: ["x-discourse"],
  },
  {
    name: "MyBB",
    isForum: true,
    html: ["mybb"],
    meta: ["mybb"],
  },
  {
    name: "SMF",
    isForum: true,
    html: ["simple machines"],
    meta: ["simple machines forum"],
  },
  {
    name: "Vanilla Forums",
    isForum: true,
    html: ["vanilla forums"],
    meta: ["vanilla"],
  },
  {
    name: "Flarum",
    isForum: true,
    html: ["flarum"],
    meta: ["flarum"],
  },
  {
    name: "NodeBB",
    isForum: true,
    html: ["nodebb"],
    meta: ["nodebb"],
  },
  {
    name: "PunBB",
    isForum: true,
    html: ["punbb"],
    meta: ["punbb"],
  },
  {
    name: "FluxBB",
    isForum: true,
    html: ["fluxbb"],
    meta: ["fluxbb"],
  },
  {
    name: "bbPress",
    isForum: true,
    html: ["bbpress"],
    meta: ["bbpress"],
  },
  {
    name: "WoltLab Suite Forum",
    isForum: true,
    html: ["wcf"],
    meta: ["woltlab"],
  },
  {
    name: "YaBB",
    isForum: true,
    html: ["yabb"],
    meta: ["yabb"],
  },
  {
    name: "miniBB",
    isForum: true,
    html: ["minibb"],
    meta: ["minibb"],
  },
  {
    name: "Phorum",
    isForum: true,
    html: ["phorum"],
    meta: ["phorum"],
  },
  {
    name: "Simple Forum",
    isForum: true,
    html: ["simple forum"],
    meta: ["simple forum"],
  },
  {
    name: "Ikonboard",
    isForum: true,
    html: ["ikonboard"],
    meta: ["ikonboard"],
  },
  {
    name: "UseBB",
    isForum: true,
    html: ["usebb"],
    meta: ["usebb"],
  },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, ms, label) {
  if (!ms || ms <= 0) return promise;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(label || "Operation timeout"));
    }, ms);

    promise
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function normalizeDomain(line) {
  if (!line) return null;
  const value = String(line).trim().toLowerCase();
  if (!value) return null;
  if (value.includes("/")) return null;
  return value;
}

function parseMetaGenerator(html) {
  const match = html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)["']/i);
  if (match) return match[1].toLowerCase();
  return null;
}

function detectLangFromHtml(html) {
  const htmlLang = html.match(/<html[^>]+lang=["']([^"']+)["']/i);
  if (htmlLang) return htmlLang[1].toLowerCase();
  const metaLang = html.match(/<meta[^>]+http-equiv=["']content-language["'][^>]*content=["']([^"']+)["']/i);
  if (metaLang) return metaLang[1].toLowerCase();
  const metaNameLang = html.match(/<meta[^>]+name=["']language["'][^>]*content=["']([^"']+)["']/i);
  if (metaNameLang) return metaNameLang[1].toLowerCase();
  return null;
}

function detectLang({ headers, body }) {
  const headerLang = headers["content-language"];
  if (headerLang) return String(headerLang).split(",")[0].trim().toLowerCase();
  if (body) return detectLangFromHtml(body);
  return null;
}

function detectCms({ headers, body }) {
  const headerEntries = Object.entries(headers).map(
    ([key, value]) => `${String(key).toLowerCase()}: ${String(value).toLowerCase()}`
  );
  const html = (body || "").toLowerCase();
  const metaGenerator = parseMetaGenerator(body || "");

  for (const signature of CMS_SIGNATURES) {
    const htmlMatch = (signature.html || []).some((token) => html.includes(token.toLowerCase()));
    const headerMatch = (signature.headers || []).some((token) =>
      headerEntries.some((header) => header.includes(token.toLowerCase()))
    );
    const metaMatch = (signature.meta || []).some((token) => metaGenerator && metaGenerator.includes(token.toLowerCase()));

    if (htmlMatch || headerMatch || metaMatch) {
      return {
        cms: signature.name,
        is_forum: signature.isForum,
        matched_by: htmlMatch ? "html" : headerMatch ? "header" : "meta",
      };
    }
  }

  return { cms: null, is_forum: false, matched_by: null };
}

async function logTask(taskId, level, message) {
  const payload = {
    task_id: taskId,
    level,
    message,
  };
  await db("task_logs").insert(payload);
  // eslint-disable-next-line no-console
  console.log(`[task:${taskId}] [${level}] ${message}`);
}

async function getTaskById(taskId) {
  return db("tasks").where({ id: taskId }).first();
}

async function updateTask(taskId, patch) {
  const update = { ...patch, updated_at: db.fn.now() };
  const [row] = await db("tasks").where({ id: taskId }).update(update).returning("*");
  return row || null;
}

async function loadProxyPool(proxyFile) {
  try {
    const raw = await fs.promises.readFile(proxyFile, "utf8");
    const list = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => (line.startsWith("http") ? line : `http://${line}`));
    return {
      list,
      index: 0,
      next() {
        if (!this.list.length) return null;
        const proxy = this.list[this.index % this.list.length];
        this.index += 1;
        return proxy;
      },
    };
  } catch (error) {
    return {
      list: [],
      index: 0,
      next() {
        return null;
      },
    };
  }
}

function createProxyAgent(proxyUrl, targetUrl) {
  if (!proxyUrl) return null;
  if (targetUrl.startsWith("https:")) {
    return new HttpsProxyAgent(proxyUrl);
  }
  return new HttpProxyAgent(proxyUrl);
}

async function requestUrl(url, { timeoutMs, maxBytes, userAgent, proxyUrl }) {
  return new Promise((resolve, reject) => {
    const isHttps = url.startsWith("https:");
    const lib = isHttps ? https : http;
    const agent = createProxyAgent(proxyUrl, url);

    const req = lib.request(
      url,
      {
        method: "GET",
        headers: {
          "User-Agent": userAgent,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        timeout: timeoutMs,
        agent,
      },
      (res) => {
        const chunks = [];
        let size = 0;

        res.on("data", (chunk) => {
          size += chunk.length;
          if (size > maxBytes) {
            req.destroy(new Error("Response size limit exceeded"));
            return;
          }
          chunks.push(chunk);
        });

        res.on("end", () => {
          clearTimeout(timer);
          const body = Buffer.concat(chunks).toString("utf8");
          resolve({
            status: res.statusCode || 0,
            headers: res.headers || {},
            body,
          });
        });
      }
    );

    const timer = setTimeout(() => {
      req.destroy(new Error("Request timeout"));
    }, timeoutMs);

    req.on("timeout", () => req.destroy(new Error("Request timeout")));
    req.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    req.end();
  });
}

async function fetchWithRetries(domain, config, proxyPool) {
  const urlHttps = `https://${domain}`;
  const urlHttp = `http://${domain}`;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt += 1) {
    const proxyUrl = proxyPool.next();
    try {
      const response = await requestUrl(urlHttps, {
        timeoutMs: config.requestTimeoutMs,
        maxBytes: config.maxHtmlBytes,
        userAgent: config.userAgent,
        proxyUrl,
      });
      return { response, proxyUrl, url: urlHttps };
    } catch (error) {
      try {
        const response = await requestUrl(urlHttp, {
          timeoutMs: config.requestTimeoutMs,
          maxBytes: config.maxHtmlBytes,
          userAgent: config.userAgent,
          proxyUrl,
        });
        return { response, proxyUrl, url: urlHttp };
      } catch (innerError) {
        if (attempt === config.maxAttempts) {
          throw innerError;
        }
      }
    }
  }

  throw new Error("Retries exhausted");
}

async function ensureTaskRunning(taskId, config) {
  const task = await getTaskById(taskId);
  if (!task) return null;

  if (task.status === "paused") {
    await logTask(taskId, "info", "Task paused, waiting for resume");
    while (true) {
      await sleep(config.pollIntervalMs);
      const latest = await getTaskById(taskId);
      if (!latest) return null;
      if (latest.status === "stopped") return null;
      if (latest.status === "running") return latest;
    }
  }

  if (task.status !== "running") {
    return null;
  }

  return task;
}

async function* readLinesWithOffset(filePath, startOffset = 0) {
  const stream = fs.createReadStream(filePath, { start: startOffset });
  let buffer = Buffer.alloc(0);
  let processedBytes = startOffset;

  for await (const chunk of stream) {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const idx = buffer.indexOf(0x0a);
      if (idx === -1) break;
      const lineBuf = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      processedBytes += idx + 1;
      const line = lineBuf.toString("utf8").replace(/\r$/, "");
      yield { line, offset: processedBytes };
    }
  }

  if (buffer.length > 0) {
    processedBytes += buffer.length;
    const line = buffer.toString("utf8").replace(/\r$/, "");
    yield { line, offset: processedBytes };
  }
}

async function importDomains(task, config) {
  if (task.resume_token === "imported") {
    return true;
  }

  const files = (await fs.promises.readdir(config.domainsDir))
    .filter((name) => name.endsWith(".txt"))
    .sort();

  if (!files.length) {
    await logTask(task.id, "warn", `No domain files in ${config.domainsDir}`);
    return true;
  }

  let startFileIndex = 0;
  let startOffset = 0;

  if (task.current_file) {
    const idx = files.indexOf(task.current_file);
    if (idx >= 0) {
      startFileIndex = idx;
      startOffset = Number(task.current_offset || 0);
    }
  }

  let totalSeen = Number(task.total || 0);
  let batch = [];
  let processedSinceStatus = 0;

  for (let i = startFileIndex; i < files.length; i += 1) {
    const fileName = files[i];
    const filePath = path.join(config.domainsDir, fileName);

    await logTask(task.id, "info", `Importing domains from ${fileName} starting at offset ${startOffset}`);

    for await (const { line, offset } of readLinesWithOffset(filePath, startOffset)) {
      const domain = normalizeDomain(line);
      startOffset = offset;
      if (!domain) continue;

      batch.push({ domain });
      totalSeen += 1;

      if (batch.length >= config.batchInsertSize) {
        await insertDomainsBatch(batch, config);
        await updateTask(task.id, {
          total: totalSeen,
          current_file: fileName,
          current_offset: startOffset,
          last_domain: batch[batch.length - 1].domain,
        });
        await logTask(task.id, "info", `Imported batch ${batch.length} from ${fileName}, total ${totalSeen}`);
        batch = [];
        processedSinceStatus += 1;

        if (processedSinceStatus >= config.statusCheckInterval) {
          const running = await ensureTaskRunning(task.id, config);
          if (!running) return false;
          processedSinceStatus = 0;
        }
      }
    }

    if (batch.length > 0) {
      await insertDomainsBatch(batch, config);
      await updateTask(task.id, {
        total: totalSeen,
        current_file: fileName,
        current_offset: startOffset,
        last_domain: batch[batch.length - 1].domain,
      });
      await logTask(task.id, "info", `Imported batch ${batch.length} from ${fileName}, total ${totalSeen}`);
      batch = [];
    }

    startOffset = 0;
  }

  await updateTask(task.id, {
    current_file: null,
    current_offset: null,
    last_domain: null,
    resume_token: "imported",
  });

  await logTask(task.id, "info", "Domain import completed");
  return true;
}

async function detectDomains(task, config, proxyPool) {
  let processedSinceStatus = 0;
  let errors = Number(task.errors || 0);
  let processed = Number(task.processed || 0);
  const detectTimeoutMs = Number(
    config.detectItemTimeoutMs || config.requestTimeoutMs * Math.max(1, config.maxAttempts) * 2
  );

  while (true) {
    const running = await ensureTaskRunning(task.id, config);
    if (!running) return false;

    const batch = await db("domains")
      .select("id", "domain")
      .whereNull("checked_at")
      .limit(config.detectBatchSize);

    if (!batch.length) {
      await logTask(task.id, "info", "No more unchecked domains");
      break;
    }

    const concurrency = Math.max(1, Number(config.detectConcurrency || 1));
    const workerCount = Math.min(concurrency, batch.length);
    let nextIndex = 0;
    let aborted = false;

    const runWorker = async () => {
      while (true) {
        if (aborted) return;
        const idx = nextIndex;
        nextIndex += 1;
        if (idx >= batch.length) return;

        const item = batch[idx];
        const domain = item.domain;
        try {
          const { response, proxyUrl, url } = await withTimeout(
            fetchWithRetries(domain, config, proxyPool),
            detectTimeoutMs,
            "Detection timeout"
          );
          const lang = detectLang({ headers: response.headers, body: response.body });
          const cmsResult = detectCms({ headers: response.headers, body: response.body });

          await db("domains").where({ id: item.id }).update({
            http_status: response.status,
            lang,
            cms: cmsResult.cms,
            is_forum: cmsResult.is_forum,
            checked_at: db.fn.now(),
            updated_at: db.fn.now(),
          });

          processed += 1;
          await updateTask(task.id, { processed });
          await logTask(
            task.id,
            "info",
            `Checked ${domain} via ${url} ${response.status} cms=${cmsResult.cms || "-"} lang=${lang || "-"} proxy=${proxyUrl || "none"}`
          );
        } catch (error) {
          errors += 1;
          processed += 1;
          await updateTask(task.id, { processed, errors });
          await db("domains").where({ id: item.id }).update({
            http_status: null,
            checked_at: db.fn.now(),
            updated_at: db.fn.now(),
          });
          await logTask(task.id, "error", `Failed ${domain}: ${error.message}`);
        }

        processedSinceStatus += 1;
        if (processedSinceStatus >= config.statusCheckInterval) {
          const ok = await ensureTaskRunning(task.id, config);
          if (!ok) {
            aborted = true;
            return;
          }
          processedSinceStatus = 0;
        }
      }
    };

    const workers = Array.from({ length: workerCount }, () => runWorker());
    await Promise.all(workers);

    if (aborted) return false;
  }

  return true;
}

async function runTask(task, config, proxyPool) {
  await logTask(task.id, "info", "Worker picked up task");

  const imported = await importDomains(task, config);
  if (!imported) return;

  const detected = await detectDomains(task, config, proxyPool);
  if (!detected) return;

  await updateTask(task.id, { status: "stopped", stopped_at: db.fn.now() });
  await logTask(task.id, "info", "Task completed and stopped");
}

async function startWorker() {
  await initDb();
  const config = { ...DEFAULT_CONFIG };
  const proxyPool = await loadProxyPool(config.proxyFile);

  // eslint-disable-next-line no-console
  console.log(`Worker started. Domains: ${config.domainsDir}, proxies: ${proxyPool.list.length}`);

  while (true) {
    const task = await db("tasks").orderBy("id", "desc").first();
    if (!task || task.status !== "running") {
      await sleep(config.pollIntervalMs);
      continue;
    }

    await runTask(task, config, proxyPool);
  }
}

startWorker().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Worker fatal error", error);
  process.exit(1);
});
