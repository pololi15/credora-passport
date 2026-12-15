import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import {
  CreateTableCommand,
  DeleteTableCommand,
  DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import { smokeFlow } from "./smoke-flow.mjs";

// Use a one-off table and synthetic signing values for the loopback emulator.
const endpoint = new URL(
  process.env.LOCAL_DYNAMO_URL ?? "http://127.0.0.1:8000",
);
if (
  endpoint.hostname !== "127.0.0.1" ||
  endpoint.protocol !== "http:" ||
  endpoint.username ||
  endpoint.password ||
  endpoint.pathname !== "/" ||
  endpoint.search ||
  endpoint.hash
)
  throw new Error("Se requiere DynamoDB Local en loopback.");
const table = "credora-smoke-" + randomUUID();
Object.assign(process.env, {
  TABLE_NAME: table,
  PUBLIC_ORIGIN: "https://lambda-test.invalid",
  ETHERSCAN_PARAMETER: "",
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "local",
  AWS_SECRET_ACCESS_KEY: "local",
  AWS_ENDPOINT_URL_DYNAMODB: endpoint.origin,
  AWS_EC2_METADATA_DISABLED: "true",
  AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "false",
  AWS_SDK_LOAD_CONFIG: "0",
});
delete process.env.AWS_PROFILE;
delete process.env.AWS_SESSION_TOKEN;
const db = new DynamoDBClient({
  endpoint: endpoint.origin,
  region: "us-east-1",
  credentials: { accessKeyId: "local", secretAccessKey: "local" },
  maxAttempts: 1,
});
const require = createRequire(import.meta.url);
const entry = require.resolve(
  process.argv.includes("--sam")
    ? "../.aws-sam/build/PassportFunction/index.cjs"
    : "../dist/lambda/index.cjs",
);
async function call(path, { method = "GET", cookie, body }) {
  // Reinitialize module state on every invocation to exercise cold-start reads.
  delete require.cache[entry];
  const { handler } = require(entry);
  const data = await handler({
    version: "2.0",
    routeKey: "$default",
    rawPath: path,
    rawQueryString: "",
    headers: {
      origin: process.env.PUBLIC_ORIGIN,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    cookies: cookie ? [cookie] : [],
    requestContext: { http: { method, sourceIp: "127.0.0.1" } },
    ...(body
      ? {
          body: Buffer.from(JSON.stringify(body)).toString("base64"),
          isBase64Encoded: true,
        }
      : {}),
  });
  return {
    status: data.statusCode,
    cookie: data.cookies[0],
    headers: new Headers(data.headers),
    body: Buffer.from(
      data.body,
      data.isBase64Encoded ? "base64" : "utf8",
    ).toString("utf8"),
  };
}
call.secure = true;
await db.send(
  new CreateTableCommand({
    TableName: table,
    BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: ["PK", "SK"].map((AttributeName) => ({
      AttributeName,
      AttributeType: "S",
    })),
    KeySchema: [
      { AttributeName: "PK", KeyType: "HASH" },
      { AttributeName: "SK", KeyType: "RANGE" },
    ],
  }),
);
try {
  const checks = await smokeFlow(call);
  console.info(
    JSON.stringify({
      utc: new Date().toISOString(),
      environment: "lambda-emulated-dynamodb-local",
      requestsPassed: checks,
    }),
  );
} finally {
  await db.send(new DeleteTableCommand({ TableName: table }));
  db.destroy();
}
