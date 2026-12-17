// Decides the plan (free or pro) from a Lemon Squeezy license key and
// writes mode / limit / plan to $GITHUB_OUTPUT. Never fails the job:
// any problem (bad key, network error) falls back to the free plan.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const MODES = ["fix", "todos", "requirements", "run"];
export const FREE_LIMIT = 1;
export const VALIDATE_URL = "https://api.lemonsqueezy.com/v1/licenses/validate";

export function loadSellerConfig(file = path.join(here, "..", "license.config.json")) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

/**
 * Ask Lemon Squeezy whether `key` is an active license for this product.
 * Returns { pro: boolean, reason: string }.
 */
export async function checkLicense(key, { seller = loadSellerConfig(), fetchImpl = fetch, timeoutMs = 10_000 } = {}) {
  if (!key) return { pro: false, reason: "no license key (free plan)" };
  if (!seller.storeId) return { pro: false, reason: "license checking is not configured by the seller (license.config.json)" };

  let res, body;
  try {
    res = await fetchImpl(VALIDATE_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ license_key: key }).toString(),
      signal: AbortSignal.timeout(timeoutMs),
    });
    body = await res.json();
  } catch (err) {
    return { pro: false, reason: `could not reach the license server (${err.message}); using the free plan` };
  }

  if (!body?.valid) return { pro: false, reason: `license key is not valid (${body?.error ?? `HTTP ${res.status}`})` };
  const status = body.license_key?.status;
  if (status && status !== "active") return { pro: false, reason: `license key is ${status}` };

  // A valid key from someone else's Lemon Squeezy store must not unlock Pro.
  const meta = body.meta ?? {};
  if (String(meta.store_id) !== String(seller.storeId)) return { pro: false, reason: "license key belongs to a different store" };
  const products = (seller.productIds ?? []).map(String);
  if (products.length && !products.includes(String(meta.product_id))) {
    return { pro: false, reason: "license key is for a different product" };
  }
  return { pro: true, reason: `Pro license active${meta.customer_name ? ` (${meta.customer_name})` : ""}` };
}

/** Turn the requested inputs + license result into what actually runs. */
export function decidePlan({ pro, mode, maxTasks }) {
  const notes = [];
  let m = String(mode || "fix").trim().toLowerCase();
  if (!MODES.includes(m)) {
    notes.push(`unknown mode "${m}", using "fix"`);
    m = "fix";
  }
  if (!pro && m !== "fix") {
    notes.push(`mode "${m}" needs FixForgeAI Pro; the free plan runs "fix" only`);
    m = "fix";
  }
  let limit = Number.parseInt(maxTasks, 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 5;
  if (!pro) limit = FREE_LIMIT;
  return { plan: pro ? "pro" : "free", mode: m, limit, notes };
}

async function main() {
  const key = (process.env.FIXFORGE_LICENSE_KEY ?? "").trim();
  const license = await checkLicense(key);
  const plan = decidePlan({ pro: license.pro, mode: process.env.FIXFORGE_MODE, maxTasks: process.env.FIXFORGE_MAX_TASKS });

  const log = license.pro ? console.log : (msg) => console.log(key ? `::warning::${msg}` : msg);
  log(`FixForgeAI: ${license.reason}`);
  for (const n of plan.notes) console.log(`::notice::${n}`);
  if (!license.pro) console.log("Upgrade to FixForgeAI Pro for more fixes per run plus TODO and requirements modes.");
  console.log(`Plan: ${plan.plan}  mode: ${plan.mode}  max tasks: ${plan.limit}`);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `plan=${plan.plan}\nmode=${plan.mode}\nlimit=${plan.limit}\n`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    // Never break the user's pipeline over licensing.
    console.log(`::warning::license check crashed (${err.message}); using the free plan`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `plan=free\nmode=fix\nlimit=${FREE_LIMIT}\n`);
  });
}
