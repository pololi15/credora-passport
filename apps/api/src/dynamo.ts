import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type TransactWriteCommandInput,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  Conflict,
  Limited,
  type Change,
  type Expected,
  type Key,
  type Row,
  type Store,
} from "./store.js";

const rowSchema = z.object({
  PK: z.string(),
  SK: z.string(),
  version: z.string(),
  ttl: z.number().int(),
  data: z.unknown(),
});
type Action = NonNullable<TransactWriteCommandInput["TransactItems"]>[number];

function condition(expected: Expected) {
  if (!expected) return {};
  if (expected === "missing")
    return { ConditionExpression: "attribute_not_exists(PK)" };
  return {
    ConditionExpression: "#ver = :ver",
    ExpressionAttributeNames: { "#ver": "version" },
    ExpressionAttributeValues: { ":ver": expected.version },
  };
}

export class DynamoStore implements Store {
  private readonly db = DynamoDBDocumentClient.from(
    new DynamoDBClient({ maxAttempts: 3 }),
    {
      marshallOptions: { removeUndefinedValues: true },
    },
  );
  constructor(private readonly table: string) {
    if (!table) throw new Error("DynamoDB table is required");
  }
  async get(key: Key): Promise<Row | undefined> {
    const result = await this.db.send(
      new GetCommand({ TableName: this.table, Key: key, ConsistentRead: true }),
    );
    return result.Item ? rowSchema.parse(result.Item) : undefined;
  }
  async list(pk: string, prefix: string, limit: number, after?: string) {
    const result = await this.db.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: { ":pk": pk, ":prefix": prefix },
        Limit: limit,
        ConsistentRead: true,
        ExclusiveStartKey: after ? { PK: pk, SK: after } : undefined,
      }),
    );
    return {
      rows: (result.Items ?? []).map((item) => rowSchema.parse(item)),
      cursor: z.string().optional().parse(result.LastEvaluatedKey?.SK),
    };
  }
  async write(changes: Change[]) {
    const actions = changes.map((change): Action => {
      const base = { TableName: this.table, ...condition(change.expected) };
      if ("put" in change) return { Put: { ...base, Item: change.put } };
      if ("remove" in change)
        return { Delete: { ...base, Key: change.remove } };
      return {
        ConditionCheck: {
          ...base,
          Key: change.check,
          ConditionExpression: "#ver = :ver",
        },
      };
    });
    try {
      await this.db.send(
        new TransactWriteCommand({
          TransactItems: actions,
          ClientRequestToken: randomUUID(),
        }),
      );
    } catch (err) {
      const result = z
        .object({
          name: z.literal("TransactionCanceledException"),
          CancellationReasons: z.array(
            z.object({ Code: z.string().optional() }),
          ),
        })
        .safeParse(err);
      if (
        result.success &&
        result.data.CancellationReasons.some((reason) =>
          ["ConditionalCheckFailed", "TransactionConflict"].includes(
            reason.Code ?? "",
          ),
        )
      )
        throw new Conflict();
      throw err;
    }
  }
  async limit(scope: string, limit: number, ttl: number) {
    try {
      await this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { PK: `RATE#${scope}`, SK: "META" },
          UpdateExpression: "SET #ttl = :ttl ADD #count :one",
          ConditionExpression:
            "attribute_not_exists(#count) OR #count < :limit",
          ExpressionAttributeNames: { "#ttl": "ttl", "#count": "count" },
          ExpressionAttributeValues: {
            ":one": 1,
            ":limit": limit,
            ":ttl": ttl,
          },
        }),
      );
    } catch (err) {
      if (
        err instanceof Error &&
        err.name === "ConditionalCheckFailedException"
      )
        throw new Limited();
      throw err;
    }
  }
}
