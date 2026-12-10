/**
 * Local stand-in for the how-to screenshots.
 * It never talks to the shared database. Demo login: demo@example.com / demo-flower-2026
 */
import { createServer } from "node:http";

const USER = "22222222-2222-4222-8222-222222222222";
const FARM = "11111111-1111-4111-8111-111111111111";
const BLOCK = "33333333-3333-4333-8333-333333333331";
const BED_A = "33333333-3333-4333-8333-333333333332";
const BED_B = "33333333-3333-4333-8333-333333333333";
const PLANT_ON = "44444444-4444-4444-8444-444444444441";
const PLANT_WAIT = "44444444-4444-4444-8444-444444444442";
const VBLOCK = "55555555-5555-4555-8555-555555555551";
const VAREA = "55555555-5555-4555-8555-555555555552";
const VBED_A = "55555555-5555-4555-8555-555555555553";
const VBED_B = "55555555-5555-4555-8555-555555555554";
const VBED_C = "55555555-5555-4555-8555-555555555555";
const CROP = "66666666-6666-4666-8666-666666666661";
const CROP_B = "66666666-6666-4666-8666-666666666662";
const VPLANT = "77777777-7777-4777-8777-777777777771";
const FROST = "88888888-8888-4888-8888-888888888881";

const lng = -1.257;
const lat = 51.752;
const ring = [
  [lng - 0.00022, lat - 0.00012],
  [lng + 0.00042, lat - 0.00012],
  [lng + 0.00042, lat + 0.00032],
  [lng - 0.00022, lat + 0.00032],
  [lng - 0.00022, lat - 0.00012],
];

function rect(centerLng, centerLat) {
  return { type: "rectangle", center: [centerLng, centerLat], lengthM: 8, widthM: 1, rotationDeg: 90 };
}

const users = new Map();
const usersById = new Map();
const tokens = new Map();
const demo = {
  id: USER,
  email: "demo@example.com",
  password: "demo-flower-2026",
  displayName: "Demo",
  sections: ["flowers", "veg"],
  confirmed: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};
users.set(demo.email, demo);
usersById.set(demo.id, demo);

const tables = {
  farms: [
    {
      id: FARM,
      user_id: USER,
      name: "Demo Flower Farm",
      season_year: 2026,
      place_name: "Oxford",
      postal_code: "OX1 1AA",
      country: "United Kingdom",
      latitude: lat,
      longitude: lng,
      hemisphere: "north",
      frost_free: false,
      occasional_frost: false,
      last_spring_month: 4,
      last_spring_day: 21,
      first_autumn_month: 10,
      first_autumn_day: 20,
      season_length_days: 182,
      usda_zone: "8b",
      rhs_rating: "H4",
      summer: "mild",
      winter_min_c: -5,
      tropical: false,
      frost_source: "Average for Oxford",
      frost_note: null,
      plan_top: "north",
      boundary: { type: "Polygon", coordinates: [ring] },
      created_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  farm_crops: [
    { id: "crop-1", farm_id: FARM, flower_slug: "sweet-pea", status: "planting", successions: 1 },
    { id: "crop-2", farm_id: FARM, flower_slug: "cosmos", status: "planting", successions: 1 },
    { id: "crop-3", farm_id: FARM, flower_slug: "dahlia", status: "planting", successions: 1 },
  ],
  bed_blocks: [
    {
      id: BLOCK,
      farm_id: FARM,
      area_name: "Field",
      name: "1",
      bed_length_m: 8,
      bed_width_cm: 100,
      path_width_cm: 40,
      bed_count: 2,
      rotation_deg: 90,
      origin: [lng, lat],
      along_sign: 1,
      across_sign: 1,
      season_year: 2026,
    },
  ],
  beds: [
    { id: BED_A, farm_id: FARM, name: "1-1", length_cm: 800, width_cm: 100, bed_kind: "annual", position_x: 0, position_y: 0, geometry: rect(lng, lat), block_id: BLOCK, block_index: 1 },
    { id: BED_B, farm_id: FARM, name: "1-2", length_cm: 800, width_cm: 100, bed_kind: "annual", position_x: 0, position_y: 1, geometry: rect(lng, lat + 0.00018), block_id: BLOCK, block_index: 2 },
  ],
  bed_plants: [{ id: "planted-1", farm_id: FARM, bed_id: BED_A, flower_slug: "sweet-pea" }],
  flowers: [],
  farm_flowers: [],
  plantings: [
    {
      id: PLANT_ON,
      farm_id: FARM,
      flower_slug: "sweet-pea",
      variety: "Cupani",
      method: "indoor",
      nursery_start: "2026-03-10",
      field_date: "2026-04-28",
      bloom_start: "2026-06-15",
      bloom_end: "2026-08-15",
      lift_date: null,
      first_bloom_year: 2026,
      spans_years: false,
      bed_id: BED_A,
      season_year: 2026,
      beds_needed: 1,
      notes: "",
    },
    {
      id: PLANT_WAIT,
      farm_id: FARM,
      flower_slug: "cosmos",
      variety: "Sensation",
      method: "direct",
      nursery_start: null,
      field_date: "2026-05-12",
      bloom_start: "2026-07-10",
      bloom_end: "2026-09-20",
      lift_date: null,
      first_bloom_year: 2026,
      spans_years: false,
      bed_id: null,
      season_year: 2026,
      beds_needed: 1,
      notes: "",
    },
  ],
  planting_beds: [{ planting_id: PLANT_ON, bed_id: BED_A }],
  tasks: [],
  veg_blocks: [
    {
      id: VBLOCK,
      farm_id: FARM,
      name: "Block 4",
      type: "open_field",
      bed_length: 15,
      bed_width: 0.75,
      path_width: 0.4,
      unit: "m",
      notes: "",
      sort_order: 1,
      farm_area_id: VAREA,
      center_lat: lat,
      center_lng: lng,
      rotation_deg: 0,
      span_length_m: 15,
      span_width_m: 4,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  veg_farm_areas: [
    {
      id: VAREA,
      farm_id: FARM,
      name: "Field",
      outline_json: JSON.stringify(ring),
      area_m2: 800,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  veg_beds: [
    { id: VBED_A, farm_id: FARM, block_id: VBLOCK, label: "4A", position: 1, length: 15, width: 0.75, shared_bed_id: null, created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z" },
    { id: VBED_B, farm_id: FARM, block_id: VBLOCK, label: "4B", position: 2, length: 15, width: 0.75, shared_bed_id: null, created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z" },
    { id: VBED_C, farm_id: FARM, block_id: VBLOCK, label: "4C", position: 3, length: 15, width: 0.75, shared_bed_id: null, created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z" },
  ],
  veg_crops: [crop(CROP, "Beetroot", "Boltardy", "direct_seeded", 0), crop(CROP_B, "Lettuce", "Little Gem", "transplanted", 28)],
  veg_companions: [],
  veg_vegetables: [],
  veg_frost_locations: [
    {
      id: FROST,
      country: "United Kingdom",
      region: "Oxfordshire",
      name: "Oxford",
      latitude: lat,
      longitude: lng,
      last_spring_frost: "04-21",
      first_autumn_frost: "10-20",
      source_name: "Demo average",
      source_url: "",
    },
  ],
  veg_farm_settings: [
    {
      id: "settings-1",
      farm_id: FARM,
      country: "United Kingdom",
      location_label: "Oxford",
      frost_location_id: FROST,
      latitude: lat,
      longitude: lng,
      manual_last_spring_frost: "04-21",
      manual_first_autumn_frost: "10-20",
      use_manual_frost: false,
      rotation_years: 4,
      standard_bed_length_m: 15,
    },
  ],
  veg_plantings: [
    {
      id: VPLANT,
      farm_id: FARM,
      crop_id: CROP,
      season_year: 2026,
      planting_method: "direct_seeded",
      date_mode: "field_planting",
      anchor_date: "2026-05-01",
      nursery_start_date: null,
      field_planting_date: "2026-05-01",
      first_harvest_date: "2026-07-01",
      last_harvest_date: "2026-07-21",
      bed_feet: 50,
      predicted_yield: 20,
      yield_unit: "kg",
      succession_group_id: null,
      succession_index: 1,
      succession_count: 1,
      parent_planting_id: null,
      notes: "",
      beds_needed: 1,
      bed_length_m: 15,
      rows_per_bed: 3,
      in_row_spacing_cm: 8,
      expected_revenue: null,
      used_days_to_maturity: 60,
      used_days_in_nursery: 0,
      used_harvest_window_days: 21,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  veg_planting_beds: [{ farm_id: FARM, planting_id: VPLANT, bed_id: VBED_B }],
  veg_custom_task_types: [],
  veg_tasks: [],
  veg_crop_overrides: [],
};

function crop(id, name, cultivar, method, nursery) {
  return {
    id,
    farm_id: null,
    name,
    cultivar,
    category: "Vegetable",
    planting_method: method,
    days_to_maturity: 60,
    days_in_nursery: nursery,
    harvest_window_days: 21,
    rows_per_bed: 3,
    in_row_spacing_in: 3,
    yield_per_100_bed_feet: 80,
    yield_unit: "kg",
    color: name === "Beetroot" ? "#8d3b4a" : "#6d8a74",
    notes: "",
    vegetable_id: null,
    family: name === "Beetroot" ? "Amaranthaceae" : "Asteraceae",
    frost_tolerance: "hardy",
    min_soil_temp_c: 8,
    supplier: "",
    source_name: "",
    source_url: "",
    between_row_cm: 30,
    germination_temp_min: 8,
    germination_temp_max: 25,
    germination_days_min: 5,
    germination_days_max: 12,
    sow_indoors_start: 3,
    sow_indoors_end: 4,
    sow_outdoors_start: 4,
    sow_outdoors_end: 6,
    transplant_start: 5,
    transplant_end: 6,
    hardiness_notes: "",
    yield_is_estimate: true,
    dtm_is_typical: true,
    user_created: false,
    rotation_family: name === "Beetroot" ? "Beetroot" : "Lettuce",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

function json(res, status, body) {
  const payload = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
  });
  res.end(payload);
}

function userRecord(user) {
  const now = new Date().toISOString();
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: now,
    confirmed_at: now,
    last_sign_in_at: now,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { display_name: user.displayName, enabled_sections: user.sections },
    created_at: user.createdAt,
    updated_at: now,
    is_anonymous: false,
  };
}

function sessionFor(user) {
  const access = jwt(user.id);
  const refresh = `refresh-${user.id}`;
  tokens.set(access, user.id);
  tokens.set(refresh, user.id);
  return { access_token: access, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: refresh, user: userRecord(user) };
}

function jwt(sub) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub, role: "authenticated", aud: "authenticated", exp: now + 3600, iat: now })}.signature`;
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

function bearer(req) {
  const token = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  const id = tokens.get(token);
  return id ? usersById.get(id) : null;
}

function filterRows(name, url) {
  let rows = [...(tables[name] ?? [])];
  for (const [key, value] of url.searchParams) {
    if (key === "select" || key === "order") continue;
    if (key === "or") {
      const parts = value.replace(/^\(|\)$/g, "").split(",");
      rows = rows.filter((row) =>
        parts.some((part) => {
          const bits = part.split(".");
          const column = bits[0];
          const op = bits[1];
          const expected = bits.slice(2).join(".");
          if (op === "is") return row[column] == null;
          if (op === "eq") return String(row[column]) === expected;
          return false;
        }),
      );
      continue;
    }
    if (value.startsWith("eq.")) rows = rows.filter((row) => String(row[key]) === value.slice(3));
    if (value.startsWith("in.(")) {
      const allowed = new Set(value.slice(4, -1).split(","));
      rows = rows.filter((row) => allowed.has(String(row[key])));
    }
  }
  if (name === "plantings") {
    rows = rows.map((row) => ({
      ...row,
      planting_beds: tables.planting_beds.filter((link) => link.planting_id === row.id).map((link) => ({ bed_id: link.bed_id })),
    }));
  }
  return rows;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (req.method === "OPTIONS") return json(res, 204, {});
  const body = req.method === "GET" ? {} : await readBody(req);

  if (url.pathname === "/auth/v1/token" && req.method === "POST") {
    const grant = url.searchParams.get("grant_type");
    if (grant === "password") {
      const user = users.get(String(body.email ?? "").toLowerCase());
      if (!user || user.password !== body.password) return json(res, 400, { error: "invalid_grant", msg: "Invalid login credentials" });
      return json(res, 200, sessionFor(user));
    }
    if (grant === "refresh_token") {
      const id = tokens.get(String(body.refresh_token ?? ""));
      const user = id ? usersById.get(id) : null;
      if (!user) return json(res, 400, { error: "invalid_grant", msg: "Invalid refresh" });
      return json(res, 200, sessionFor(user));
    }
  }

  if (url.pathname === "/auth/v1/user" && req.method === "GET") {
    const user = bearer(req);
    if (!user) return json(res, 401, { error: "invalid_token", msg: "Invalid token" });
    return json(res, 200, userRecord(user));
  }

  if (url.pathname === "/auth/v1/logout") return json(res, 204, {});

  if (url.pathname === "/rest/v1/profiles") {
    const user = bearer(req) ?? demo;
    const row = { id: user.id, display_name: user.displayName, units: "metric", enabled_sections: user.sections, approved: true, is_admin: false };
    if (String(req.headers.accept ?? "").includes("object+json")) return json(res, 200, row);
    return json(res, 200, [row]);
  }

  if (url.pathname.startsWith("/rest/v1/")) {
    const name = url.pathname.slice("/rest/v1/".length);
    if (req.method !== "GET") return json(res, 201, []);
    const rows = filterRows(name, url);
    if (String(req.headers.accept ?? "").includes("object+json")) {
      if (rows.length !== 1) return json(res, 406, { code: "PGRST116", message: "No rows" });
      return json(res, 200, rows[0]);
    }
    return json(res, 200, rows);
  }

  return json(res, 404, { error: "not_found", path: url.pathname });
});

const port = Number(process.env.MOCK_PORT ?? 5501);
server.listen(port, "127.0.0.1", () => {
  console.log(`guide mock on ${port}`);
});
