import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const webRequire = createRequire(new URL("../apps/web/package.json", import.meta.url));
const dbRequire = createRequire(new URL("../packages/database/package.json", import.meta.url));
const { createClient } = webRequire("@supabase/supabase-js");
const { PrismaClient } = dbRequire("@prisma/client");

function getLocalSupabaseEnv() {
  const raw = execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" });
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error("Unable to parse `supabase status -o json` output.");
  }
  const status = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
  const apiUrl = new URL(status.API_URL);
  const dbUrl = new URL(status.DB_URL);
  assert.ok(
    (apiUrl.hostname === "127.0.0.1" || apiUrl.hostname === "localhost") &&
      (dbUrl.hostname === "127.0.0.1" || dbUrl.hostname === "localhost"),
    "SAFETY ABORT: test-local-rls.mjs may ONLY execute against local 127.0.0.1/localhost Supabase!"
  );
  return {
    apiUrl: status.API_URL,
    dbUrl: status.DB_URL,
    anonKey: status.ANON_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
    publishableKey: status.PUBLISHABLE_KEY,
  };
}

const results = [];
async function runCase(name, fn) {
  try {
    await fn();
    results.push({ name, status: "PASS" });
    console.log(`PASS: ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, status: "FAIL", error: msg });
    console.error(`FAIL: ${name} -> ${msg}`);
  }
}

async function createAndSignInUser(admin, apiUrl, anonKey, email, fullName) {
  const password = "LocalTest#123456";
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (created.error || !created.data.user) {
    throw new Error(`createUser(${email}) failed: ${created.error?.message}`);
  }
  const client = createClient(apiUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error || !login.data.session) {
    throw new Error(`signIn(${email}) failed: ${login.error?.message}`);
  }
  const authed = createClient(apiUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${login.data.session.access_token}` },
    },
  });
  const { data: profile, error: profErr } = await admin
    .from("users")
    .select("id,email,full_name")
    .eq("auth_user_id", created.data.user.id)
    .single();
  if (profErr || !profile) {
    throw new Error(`Profile trigger failed for ${email}: ${profErr?.message}`);
  }
  return {
    authId: created.data.user.id,
    profileId: profile.id,
    email,
    client: authed,
  };
}

async function main() {
  const local = getLocalSupabaseEnv();
  const prisma = new PrismaClient({ datasources: { db: { url: local.dbUrl } } });
  const admin = createClient(local.apiUrl, local.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(local.apiUrl, local.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const runSuffix = Date.now();
  const createdAuthIds = [];
  const createdOrgIds = [];

  try {
    // Seed 2 organizations and users covering all 8 roles in Org A + Owner/Sales in Org B
    const rolesA = ["owner", "admin", "manager", "sales", "marketing", "support", "finance", "viewer"];
    const usersA = {};
    for (const r of rolesA) {
      const u = await createAndSignInUser(
        admin,
        local.apiUrl,
        local.anonKey,
        `${r}-a-${runSuffix}@local.test`,
        `${r.toUpperCase()} A`
      );
      usersA[r] = u;
      createdAuthIds.push(u.authId);
    }
    const ownerB = await createAndSignInUser(
      admin,
      local.apiUrl,
      local.anonKey,
      `owner-b-${runSuffix}@local.test`,
      "OWNER B"
    );
    createdAuthIds.push(ownerB.authId);

    // Bootstrap Org A via real authenticated RPC create_workspace() as owner A
    const { data: orgAId, error: orgAErr } = await usersA.owner.client.rpc("create_workspace", {
      workspace_name: `Org A ${runSuffix}`,
      workspace_slug: `org-a-${runSuffix}`,
      workspace_currency: "USD",
      workspace_timezone: "UTC",
    });
    assert.ok(!orgAErr && orgAId, `create_workspace Org A failed: ${orgAErr?.message}`);
    createdOrgIds.push(orgAId);

    // Bootstrap Org B via real authenticated RPC create_workspace() as owner B
    const { data: orgBId, error: orgBErr } = await ownerB.client.rpc("create_workspace", {
      workspace_name: `Org B ${runSuffix}`,
      workspace_slug: `org-b-${runSuffix}`,
      workspace_currency: "INR",
      workspace_timezone: "Asia/Kolkata",
    });
    assert.ok(!orgBErr && orgBId, `create_workspace Org B failed: ${orgBErr?.message}`);
    createdOrgIds.push(orgBId);

    // Add remaining 7 roles into Org A
    for (const r of rolesA.filter((x) => x !== "owner")) {
      const ins = await admin.from("organization_members").insert({
        organization_id: orgAId,
        user_id: usersA[r].profileId,
        role: r,
        status: "ACTIVE",
      });
      assert.ok(!ins.error, `Failed to add ${r} to Org A: ${ins.error?.message}`);
    }

    // Seed baseline Org A & Org B entities cleanly via service_role / owner
    const { data: compA, error: compAErr } = await admin
      .from("companies")
      .insert({ organization_id: orgAId, name: "Acme Corp A" })
      .select("id")
      .single();
    assert.ok(!compAErr && compA, `seed compA failed: ${compAErr?.message}`);
    const { data: compB, error: compBErr } = await admin
      .from("companies")
      .insert({ organization_id: orgBId, name: "Beta Corp B" })
      .select("id")
      .single();
    assert.ok(!compBErr && compB, `seed compB failed: ${compBErr?.message}`);

    const { data: contactA, error: contactAErr } = await admin
      .from("contacts")
      .insert({ organization_id: orgAId, first_name: "Alice", last_name: "OrgA", company_id: compA.id, owner_id: usersA.sales.profileId })
      .select("id")
      .single();
    assert.ok(!contactAErr && contactA, `seed contactA failed: ${contactAErr?.message}`);
    const { data: contactB, error: contactBErr } = await admin
      .from("contacts")
      .insert({ organization_id: orgBId, first_name: "Bob", last_name: "OrgB", company_id: compB.id, owner_id: ownerB.profileId })
      .select("id")
      .single();
    assert.ok(!contactBErr && contactB, `seed contactB failed: ${contactBErr?.message}`);

    const { data: leadA, error: leadAErr } = await admin
      .from("leads")
      .insert({ organization_id: orgAId, name: "Lead OrgA", contact_id: contactA.id, owner_id: usersA.sales.profileId })
      .select("id")
      .single();
    assert.ok(!leadAErr && leadA, `seed leadA failed: ${leadAErr?.message}`);

    const { data: pipeA, error: pipeAErr } = await admin
      .from("pipelines")
      .select("id")
      .eq("organization_id", orgAId)
      .limit(1)
      .single();
    assert.ok(!pipeAErr && pipeA, `seed pipeA failed: ${pipeAErr?.message}`);
    const { data: stageA, error: stageAErr } = await admin
      .from("pipeline_stages")
      .select("id")
      .eq("pipeline_id", pipeA.id)
      .order("position")
      .limit(1)
      .single();
    assert.ok(!stageAErr && stageA, `seed stageA failed: ${stageAErr?.message}`);

    const { data: pipeB, error: pipeBErr } = await admin
      .from("pipelines")
      .select("id")
      .eq("organization_id", orgBId)
      .limit(1)
      .single();
    assert.ok(!pipeBErr && pipeB, `seed pipeB failed: ${pipeBErr?.message}`);
    const { data: stageB, error: stageBErr } = await admin
      .from("pipeline_stages")
      .select("id")
      .eq("pipeline_id", pipeB.id)
      .order("position")
      .limit(1)
      .single();
    assert.ok(!stageBErr && stageB, `seed stageB failed: ${stageBErr?.message}`);

    const { data: dealA, error: dealAErr } = await admin
      .from("deals")
      .insert({
        organization_id: orgAId,
        pipeline_id: pipeA.id,
        stage_id: stageA.id,
        company_id: compA.id,
        title: "Deal OrgA",
        value: 5000,
        currency: "USD",
        owner_id: usersA.sales.profileId,
      })
      .select("id")
      .single();
    assert.ok(!dealAErr && dealA, `seed dealA failed: ${dealAErr?.message}`);
    const { data: dealB, error: dealBErr } = await admin
      .from("deals")
      .insert({
        organization_id: orgBId,
        pipeline_id: pipeB.id,
        stage_id: stageB.id,
        company_id: compB.id,
        title: "Deal OrgB",
        value: 7000,
        currency: "INR",
        owner_id: ownerB.profileId,
      })
      .select("id")
      .single();
    assert.ok(!dealBErr && dealB, `seed dealB failed: ${dealBErr?.message}`);

    const { data: taskA, error: taskAErr } = await usersA.owner.client
      .from("tasks")
      .insert({
        organization_id: orgAId,
        title: "Task OrgA",
        created_by_id: usersA.owner.profileId,
        assigned_to_id: usersA.sales.profileId,
      })
      .select("id")
      .single();
    assert.ok(!taskAErr && taskA, `seed taskA failed: ${taskAErr?.message}`);

    // 1. Cross-org SELECT isolation (Org B owner reads 0 Org A rows)
    await runCase("Cross-org SELECT returns 0 Org A rows for Org B owner", async () => {
      for (const tbl of ["contacts", "companies", "leads", "deals", "tasks", "activities"]) {
        const res = await ownerB.client.from(tbl).select("id").eq("organization_id", orgAId);
        assert.ok(!res.error, `${tbl} query erred: ${res.error?.message}`);
        assert.equal(res.data.length, 0, `${tbl} leaked Org A row to Org B!`);
      }
      const orgRes = await ownerB.client.from("organizations").select("id").eq("id", orgAId);
      assert.equal(orgRes.data?.length ?? 0, 0, "organizations leaked Org A to Org B!");
    });

    // 2. Cross-org INSERT, UPDATE, DELETE rejected
    await runCase("Cross-org INSERT, UPDATE, DELETE targeting Org A rejected for Org B owner", async () => {
      const ins = await ownerB.client.from("contacts").insert({
        organization_id: orgAId,
        first_name: "Intruder",
      });
      assert.ok(ins.error, "Expected cross-org INSERT to be rejected");

      const upd = await ownerB.client
        .from("contacts")
        .update({ first_name: "Tampered" })
        .eq("id", contactA.id)
        .select("id");
      assert.equal(upd.data?.length ?? 0, 0, "Cross-org UPDATE modified Org A contact");

      const del = await ownerB.client.from("tasks").delete().eq("id", taskA.id).select("id");
      assert.equal(del.data?.length ?? 0, 0, "Cross-org DELETE removed Org A task");

      const checkTask = await admin.from("tasks").select("id").eq("id", taskA.id).single();
      assert.equal(checkTask.data?.id, taskA.id);
    });

    // 3. All 8 roles matrix in Org A
    await runCase("All 8 roles enforce read/write boundaries matching RBAC & RLS (incl. 0010 & 0013)", async () => {
      // Contacts read for ALL 8 roles including marketing (migration 0013 fix!)
      for (const r of rolesA) {
        const cRead = await usersA[r].client.from("contacts").select("id").eq("id", contactA.id);
        assert.equal(cRead.data?.length, 1, `Role ${r} must read contacts`);
      }
      // Contacts create: owner/admin/manager/sales succeed; marketing/support/finance/viewer fail
      for (const r of ["owner", "admin", "manager", "sales"]) {
        const cIns = await usersA[r].client
          .from("contacts")
          .insert({ organization_id: orgAId, first_name: `By-${r}` })
          .select("id")
          .single();
        assert.ok(!cIns.error, `Role ${r} should create contact: ${cIns.error?.message}`);
      }
      for (const r of ["marketing", "support", "finance", "viewer"]) {
        const cDeny = await usersA[r].client
          .from("contacts")
          .insert({ organization_id: orgAId, first_name: `Deny-${r}` });
        assert.ok(cDeny.error, `Role ${r} must NOT create contact`);
      }

      // Companies read vs manage (sales cannot manage companies; manager can)
      assert.equal((await usersA.marketing.client.from("companies").select("id").eq("id", compA.id)).data?.length, 0);
      assert.equal((await usersA.support.client.from("companies").select("id").eq("id", compA.id)).data?.length, 0);
      assert.equal((await usersA.sales.client.from("companies").select("id").eq("id", compA.id)).data?.length, 1);
      const salesCo = await usersA.sales.client
        .from("companies")
        .insert({ organization_id: orgAId, name: "DeniedCo" });
      assert.ok(salesCo.error, "Sales must not insert company");
      const mgrCo = await usersA.manager.client
        .from("companies")
        .insert({ organization_id: orgAId, name: "AllowedMgrCo" })
        .select("id")
        .single();
      assert.ok(!mgrCo.error, `Manager should insert company: ${mgrCo.error?.message}`);

      // Leads & Deals update restriction (0010): sales can create, cannot update existing; manager/admin/owner can update
      const mktLead = await usersA.marketing.client
        .from("leads")
        .insert({ organization_id: orgAId, name: "Mkt Lead" })
        .select("id")
        .single();
      assert.ok(!mktLead.error, "Marketing must create lead");
      const salesLeadUpd = await usersA.sales.client
        .from("leads")
        .update({ name: "SalesEdited" })
        .eq("id", leadA.id)
        .select("id");
      assert.equal(salesLeadUpd.data?.length ?? 0, 0, "Sales must not update existing lead (0010)");
      const mgrLeadUpd = await usersA.manager.client
        .from("leads")
        .update({ status: "CONTACTED" })
        .eq("id", leadA.id)
        .select("id");
      assert.equal(mgrLeadUpd.data?.length, 1, "Manager must update lead");

      const salesDeal = await usersA.sales.client
        .from("deals")
        .insert({
          organization_id: orgAId,
          pipeline_id: pipeA.id,
          stage_id: stageA.id,
          title: "Sales Deal",
          value: 1000,
          currency: "USD",
          owner_id: usersA.sales.profileId,
        })
        .select("id")
        .single();
      assert.ok(!salesDeal.error, `Sales must create deal: ${salesDeal.error?.message}`);
      const salesDealUpd = await usersA.sales.client
        .from("deals")
        .update({ title: "SalesEditedDeal" })
        .eq("id", dealA.id)
        .select("id");
      assert.equal(salesDealUpd.data?.length ?? 0, 0, "Sales must not update existing deal (0010)");
      const adminDealUpd = await usersA.admin.client
        .from("deals")
        .update({ title: "AdminUpdatedDeal" })
        .eq("id", dealA.id)
        .select("id");
      assert.equal(adminDealUpd.data?.length, 1, "Admin must update deal");

      // Support: tasks & activities allowed; leads & deals unreadable
      assert.equal((await usersA.support.client.from("leads").select("id").eq("id", leadA.id)).data?.length, 0);
      assert.equal((await usersA.support.client.from("deals").select("id").eq("id", dealA.id)).data?.length, 0);
      const supTask = await usersA.support.client
        .from("tasks")
        .insert({ organization_id: orgAId, title: "Support Task", created_by_id: usersA.support.profileId })
        .select("id")
        .single();
      assert.ok(!supTask.error, "Support should create task");

      // Finance: deals/companies readable; tasks/leads unreadable; invoices writable
      assert.equal((await usersA.finance.client.from("deals").select("id").eq("id", dealA.id)).data?.length, 1);
      assert.equal((await usersA.finance.client.from("tasks").select("id").eq("id", taskA.id)).data?.length, 0);
      const finInv = await usersA.finance.client
        .from("invoices")
        .insert({
          organization_id: orgAId,
          number: `INV-${runSuffix}`,
          customer_name: "Acme Customer",
          total: 500,
          currency: "USD",
        })
        .select("id")
        .single();
      assert.ok(!finInv.error, `Finance should create invoice: ${finInv.error?.message}`);

      // Viewer: read-only across core CRM; writes denied; pipelines readable (0013 SELECT intact after split)
      assert.equal((await usersA.viewer.client.from("deals").select("id").eq("id", dealA.id)).data?.length, 1);
      assert.equal((await usersA.viewer.client.from("pipelines").select("id").eq("id", pipeA.id)).data?.length, 1);
      const viewerWrite = await usersA.viewer.client
        .from("tasks")
        .insert({ organization_id: orgAId, title: "ViewerDenied" });
      assert.ok(viewerWrite.error, "Viewer write must be denied");
      const salesPipeIns = await usersA.sales.client
        .from("pipelines")
        .insert({ organization_id: orgAId, name: "RoguePipeline" });
      assert.ok(salesPipeIns.error, "Sales must not create pipeline after 0013 policy split");
    });

    // 4. Cross-tenant FK / assignment trigger guards
    await runCase("Cross-tenant contact/deal/lead references and non-member assignment triggers reject (23514)", async () => {
      const crossContact = await usersA.owner.client.from("contacts").insert({
        organization_id: orgAId,
        first_name: "CrossComp",
        company_id: compB.id,
      });
      assert.equal(crossContact.error?.code, "23514", `Expected 23514, got ${crossContact.error?.message}`);

      const crossDealPipe = await usersA.owner.client.from("deals").insert({
        organization_id: orgAId,
        pipeline_id: pipeB.id,
        stage_id: stageB.id,
        title: "CrossPipeDeal",
        value: 100,
      });
      assert.equal(crossDealPipe.error?.code, "23514");

      const crossTaskAssignee = await usersA.owner.client.from("tasks").insert({
        organization_id: orgAId,
        title: "ForeignAssignee",
        created_by_id: usersA.owner.profileId,
        assigned_to_id: ownerB.profileId,
      });
      assert.equal(crossTaskAssignee.error?.code, "23514");

      const crossContactOwner = await usersA.owner.client.from("contacts").insert({
        organization_id: orgAId,
        first_name: "ForeignOwner",
        owner_id: ownerB.profileId,
      });
      assert.equal(crossContactOwner.error?.code, "23514");
    });

    // 5. Activity & Audit-Log protections + Migration 0013 trigger tests (PostgREST + SQL)
    await runCase("Migration 0013 assert_activity_tenant_refs() enforces own actor_id, blocks spoofing/NULL/cross-org, preserves service_role", async () => {
      // Own actor_id accepted
      const okAct = await usersA.sales.client
        .from("activities")
        .insert({
          organization_id: orgAId,
          actor_id: usersA.sales.profileId,
          type: "CALL",
          subject: "Legitimate call",
          contact_id: contactA.id,
          deal_id: dealA.id,
        })
        .select("id")
        .single();
      assert.ok(!okAct.error && okAct.data?.id, `Own actor_id failed: ${okAct.error?.message}`);

      // Spoofing another active Org A member's actor_id rejected
      const spoofAct = await usersA.sales.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: usersA.owner.profileId,
        type: "NOTE",
        subject: "Spoofed actor",
      });
      assert.equal(spoofAct.error?.code, "23514");

      // NULL actor_id from authenticated user rejected
      const nullAct = await usersA.sales.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: null,
        type: "NOTE",
        subject: "Null actor",
      });
      assert.equal(nullAct.error?.code, "23514");

      // Cross-org contact_id / deal_id rejected
      const badContactAct = await usersA.owner.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: usersA.owner.profileId,
        type: "NOTE",
        subject: "Cross contact",
        contact_id: contactB.id,
      });
      assert.equal(badContactAct.error?.code, "23514");

      const badDealAct = await usersA.owner.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: usersA.owner.profileId,
        type: "NOTE",
        subject: "Cross deal",
        deal_id: dealB.id,
      });
      assert.equal(badDealAct.error?.code, "23514");

      // Support role lacks deals.view: direct PostgREST activity insert with same-org OR nonexistent deal_id must fail cleanly with 42501 (no oracle)
      const supportOwnDeal = await usersA.support.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: usersA.support.profileId,
        type: "NOTE",
        subject: "Support direct deal probe",
        deal_id: dealA.id,
      });
      assert.equal(supportOwnDeal.error?.code, "42501");

      const supportUnknownDeal = await usersA.support.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: usersA.support.profileId,
        type: "NOTE",
        subject: "Support random uuid probe",
        deal_id: "00000000-0000-4000-8000-000000000999",
      });
      assert.equal(supportUnknownDeal.error?.code, "42501");

      // Authenticated user cannot create SYSTEM activity (0009)
      const sysAct = await usersA.owner.client.from("activities").insert({
        organization_id: orgAId,
        actor_id: usersA.owner.profileId,
        type: "SYSTEM",
        subject: "Fake system event",
      });
      assert.ok(sysAct.error, "Authenticated SYSTEM activity should be rejected");

      // Service role can write SYSTEM activity with null actor_id or valid Org A actor_id
      const svcNull = await admin
        .from("activities")
        .insert({ organization_id: orgAId, actor_id: null, type: "SYSTEM", subject: "Trusted system job" })
        .select("id")
        .single();
      assert.ok(!svcNull.error, `service_role system event failed: ${svcNull.error?.message}`);

      // Service role rejects non-member actor_id
      const svcBadActor = await admin.from("activities").insert({
        organization_id: orgAId,
        actor_id: ownerB.profileId,
        type: "SYSTEM",
        subject: "Foreign actor via service",
      });
      assert.equal(svcBadActor.error?.code, "23514");

      // Audit logs client write protection
      const auditIns = await usersA.owner.client.from("audit_logs").insert({
        organization_id: orgAId,
        action: "forge",
        entity_type: "deal",
      });
      assert.ok(auditIns.error, "Authenticated client must not insert into audit_logs");
    });

    // 6. Direct PostgreSQL SQL test verifying 0013 trigger rejects anon/unauthenticated JWT role with 42501 & actor UPDATE spoofing
    await runCase("Direct Postgres SQL verifies 0013 blocks unauthenticated/anon caller (42501) and UPDATE actor spoofing (23514)", async () => {
      // Unauthenticated/anon role context directly triggering assert_activity_tenant_refs
      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('request.jwt.claims', '{"role":"anon"}', true)`);
        let gotCode = "";
        try {
          await tx.$executeRawUnsafe(
            `INSERT INTO public.activities(organization_id, actor_id, type, subject) VALUES ($1::uuid, NULL, 'NOTE', 'AnonDirect')`,
            orgAId
          );
        } catch (e) {
          gotCode = String(e.message);
        }
        assert.match(gotCode, /42501|Authenticated or trusted service-role context required/);
      });

      // Activities have no authenticated UPDATE policy (append-only via RLS), AND service_role UPDATE enforces 0013 actor guard
      const existingAct = await admin
        .from("activities")
        .insert({ organization_id: orgAId, actor_id: usersA.owner.profileId, type: "NOTE", subject: "UpdTarget" })
        .select("id")
        .single();
      assert.ok(existingAct.data?.id, `Failed to seed existingAct: ${existingAct.error?.message}`);

      const ownerActUpd = await usersA.owner.client
        .from("activities")
        .update({ actor_id: usersA.sales.profileId })
        .eq("id", existingAct.data.id)
        .select("id");
      assert.equal(ownerActUpd.data?.length ?? 0, 0, "Authenticated activity UPDATE must modify 0 rows (append-only RLS)");

      // Service role attempting to reassign actor_id to non-member Org B user must be rejected by 0013 trigger (23514)
      const svcUpdSpoof = await admin
        .from("activities")
        .update({ actor_id: ownerB.profileId })
        .eq("id", existingAct.data.id);
      assert.equal(svcUpdSpoof.error?.code, "23514", `Expected 23514 on non-member actor update, got ${svcUpdSpoof.error?.message}`);

      // Migration 0014: authenticated JWT context updating type to 'SYSTEM' must fail (42501); service_role succeeds
      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('request.jwt.claims', $1, true)`, JSON.stringify({
          role: "authenticated",
          sub: usersA.owner.authId,
        }));
        let updErr = "";
        try {
          await tx.$executeRawUnsafe(
            `UPDATE public.activities SET type = 'SYSTEM' WHERE id = $1::uuid`,
            existingAct.data.id
          );
        } catch (e) {
          updErr = String(e.message);
        }
        assert.match(updErr, /42501|System activities can only be written by trusted server processes/);
      });
    });

    // 7. Anonymous & SECURITY DEFINER function execution privileges
    await runCase("Anonymous callers blocked from tables and SECURITY DEFINER RPCs; pg_proc hardened", async () => {
      const anonContacts = await anon.from("contacts").select("id").limit(1);
      assert.equal(anonContacts.error?.code, "42501");

      const anonMemberRpc = await anon.rpc("is_org_member", { target_org: orgAId });
      assert.equal(anonMemberRpc.error?.code, "42501");

      const anonRoleRpc = await anon.rpc("has_org_role", {
        target_org: orgAId,
        allowed_roles: ["owner"],
      });
      assert.equal(anonRoleRpc.error?.code, "42501");

      const anonCreateWs = await anon.rpc("create_workspace", { workspace_name: "AnonWS" });
      assert.equal(anonCreateWs.error?.code, "42501");

      const definerRows = await prisma.$queryRawUnsafe(`
        SELECT p.proname,
               array_to_string(p.proconfig, ', ') AS fn_config,
               has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
               has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND (p.prosecdef = true OR p.proname = 'prevent_authenticated_system_activity')
      `);
      assert.equal(definerRows.length, 13, "Expected 12 SECURITY DEFINER functions plus prevent_authenticated_system_activity");
      for (const fn of definerRows) {
        assert.equal(fn.anon_exec, false, `${fn.proname} must revoke anon`);
        assert.equal(fn.fn_config, "search_path=pg_catalog, public, auth", `${fn.proname} search_path mismatch`);
        if (
          fn.proname.startsWith("assert_") ||
          fn.proname === "handle_auth_user_created" ||
          fn.proname === "prevent_authenticated_system_activity"
        ) {
          assert.equal(fn.auth_exec, false, `${fn.proname} trigger function must revoke authenticated`);
        }
      }
    });
  } finally {
    // Cleanup synthetic test records cleanly
    for (const orgId of createdOrgIds) {
      await admin.from("organizations").delete().eq("id", orgId);
    }
    for (const uid of createdAuthIds) {
      await admin.auth.admin.deleteUser(uid);
    }
    await prisma.$disconnect();
  }

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`\nLOCAL RLS INTEGRATION SUMMARY: ${passed} PASS / ${failed} FAIL (${results.length} total)`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal local RLS harness failure:", err);
  process.exit(1);
});
