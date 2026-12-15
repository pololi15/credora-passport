/** Run explicitly against a disposable DynamoDB Local instance. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  CreateTableCommand,
  DeleteTableCommand,
  DynamoDBClient,
  waitUntilTableExists,
} from "@aws-sdk/client-dynamodb";
import { createActivityLoader } from "@credora/activity";
import { createApi } from "../../apps/api/src/api";
import { DynamoStore } from "../../apps/api/src/dynamo";
import { z } from "zod";
const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.DYNAMODB_LOCAL_PORT ?? 18937);
Object.assign(process.env, {
  AWS_ENDPOINT_URL_DYNAMODB: "http://127.0.0.1:" + port,
  AWS_ACCESS_KEY_ID: "local",
  AWS_SECRET_ACCESS_KEY: "local",
  AWS_REGION: "us-east-1",
  AWS_EC2_METADATA_DISABLED: "true",
  AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "false",
});
delete process.env.AWS_PROFILE;
delete process.env.AWS_SESSION_TOKEN;
const client = new DynamoDBClient({
  endpoint: "http://127.0.0.1:" + port,
  region: "us-east-1",
  credentials: { accessKeyId: "local", secretAccessKey: "local" },
});
const table = "passport-test-" + randomUUID();
const origin = "http://127.0.0.1:4173";
function instance() {
  return createApi({
    store: new DynamoStore(table),
    loadActivity: createActivityLoader(async () => undefined),
    origin,
  });
}
const first = instance(),
  second = instance();
async function call(
  api: ReturnType<typeof instance>,
  method: string,
  path: string,
  body?: unknown,
  cookie = "",
) {
  return api(
    new Request(origin + "/api/" + path, {
      method,
      headers: { origin, cookie, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}
async function run() {
  const login = await call(first, "POST", "demo/session", {});
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const snap = await call(first, "POST", "activity/sync", {}, cookie);
  assert.equal(snap.status, 200);
  const { snapshotId } = z
    .object({ snapshotId: z.uuid() })
    .parse(await snap.json());
  const created = await call(first, "POST", "reports", { snapshotId }, cookie);
  assert.equal(created.status, 201);
  const { reportId, digest } = z
    .object({ reportId: z.uuid(), digest: z.string().length(64) })
    .parse(await created.json());
  const report = await call(
    second,
    "GET",
    "reports/" + reportId,
    undefined,
    cookie,
  );
  assert.equal(report.status, 200);
  assert.equal(
    z.object({ digest: z.string() }).parse(await report.json()).digest,
    digest,
  );
  const path = "reports/" + reportId + "/shares";
  const shared = await call(
    second,
    "POST",
    path,
    { consent: true, ttlHours: 1 },
    cookie,
  );
  assert.equal(shared.status, 201);
  const { shareId, token } = z
    .object({ shareId: z.uuid(), token: z.string() })
    .parse(await shared.json());
  const resolved = await call(first, "POST", "share/resolve", { token });
  assert.equal(resolved.status, 200);
  assert.equal(
    z
      .object({ integrityStatus: z.literal("valid"), digest: z.string() })
      .parse(await resolved.json()).digest,
    digest,
  );
  assert.equal(
    (await call(second, "DELETE", path + "/" + shareId, {}, cookie)).status,
    200,
  );
  assert.equal(
    (await call(first, "POST", "share/resolve", { token })).status,
    404,
  );
  assert.equal(
    (await call(first, "DELETE", "reports/" + reportId, {}, cookie)).status,
    200,
  );
  assert.equal(
    (await call(second, "GET", "reports/" + reportId, undefined, cookie))
      .status,
    404,
  );
}
await client.send(
  new CreateTableCommand({
    TableName: table,
    KeySchema: [
      { AttributeName: "PK", KeyType: "HASH" },
      { AttributeName: "SK", KeyType: "RANGE" },
    ],
    AttributeDefinitions: [
      { AttributeName: "PK", AttributeType: "S" },
      { AttributeName: "SK", AttributeType: "S" },
    ],
    BillingMode: "PAY_PER_REQUEST",
  }),
);
try {
  await waitUntilTableExists(
    { client, maxWaitTime: 20, minDelay: 1, maxDelay: 2 },
    { TableName: table },
  );
  await run();
  console.log(
    "DynamoDB Local: two independent API instances verified session, snapshot, report, digest, share, revocation and deletion.",
  );
} finally {
  await client.send(new DeleteTableCommand({ TableName: table }));
  client.destroy();
}
