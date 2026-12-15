import { randomBytes } from "node:crypto";
import { getAddress, isAddress, recoverMessageAddress } from "viem";
import { createSiweMessage } from "viem/siwe";
import { z } from "zod";
import {
  digest,
  hour,
  id,
  iso,
  json,
  live,
  row,
  token,
  unauthorized,
  validate,
} from "./http.js";
import { key, type Change, type Store } from "./store.js";

const challengeInput = z.strictObject({
  address: z.string().refine((value) => isAddress(value)),
});
const verifyInput = z.strictObject({
  challengeId: z.uuid(),
  signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/),
});
const challenge = z.object({
  address: z.string(),
  nonce: z.string(),
  issued: z.number(),
  origin: z.string(),
  message: z.string(),
});
export const sessionSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("demo"), ownerKey: z.string() }),
  z.object({
    mode: z.literal("real"),
    ownerKey: z.string(),
    address: z.string(),
  }),
]);
export type Session = z.infer<typeof sessionSchema>;

export class Sessions {
  private readonly url: URL;
  private readonly name: string;
  constructor(
    private readonly store: Store,
    origin: string,
  ) {
    this.url = new URL(origin);
    const local =
      this.url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(this.url.hostname);
    if (
      origin !== this.url.origin ||
      (!local && this.url.protocol !== "https:")
    )
      throw new Error("Invalid application origin");
    this.name = local ? "credora_local" : "__Host-credora";
  }
  private cookie(value: string, age: number) {
    const secure = this.url.protocol === "https:" ? "; Secure" : "";
    return `${this.name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`;
  }
  private currentKey(req: Request) {
    const cookies = (req.headers.get("cookie") ?? "")
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part.startsWith(this.name + "="));
    if (cookies.length !== 1) return undefined;
    const value = cookies[0]?.slice(this.name.length + 1);
    return value && /^[A-Za-z0-9_-]{43}$/.test(value)
      ? key("SESSION#" + digest(value))
      : undefined;
  }
  async require(req: Request, time: number) {
    const sessionKey = this.currentKey(req);
    if (!sessionKey) throw unauthorized();
    const entry = await live(this.store, sessionKey, time);
    if (!entry) throw unauthorized();
    return { entry, session: sessionSchema.parse(entry.data) };
  }
  async start(
    req: Request,
    session: Session,
    time: number,
    extra: Change[] = [],
  ) {
    const value = token();
    const previous = this.currentKey(req);
    const expires = time + 2 * hour;
    const changes = [
      ...extra,
      {
        put: row(key("SESSION#" + digest(value)), session, expires),
        expected: "missing" as const,
      },
    ];
    if (previous) changes.push({ remove: previous });
    await this.store.write(changes);
    return json(
      this.public(session, expires),
      200,
      this.cookie(value, 2 * hour),
    );
  }
  public(session: Session, expires: number) {
    return {
      mode: session.mode,
      ...(session.mode === "real" ? { address: session.address } : {}),
      expiresAt: iso(expires),
    };
  }
  async end(req: Request) {
    const previous = this.currentKey(req);
    if (!previous) throw unauthorized();
    await this.store.write([{ remove: previous }]);
    return json({ ok: true }, 200, this.cookie("", 0));
  }
  private message(
    address: string,
    nonce: string,
    issued: number,
    challengeId: string,
  ) {
    return createSiweMessage({
      address: getAddress(address),
      chainId: 1,
      domain: this.url.host,
      scheme: this.url.protocol.slice(0, -1),
      uri: this.url.origin,
      version: "1",
      issuedAt: new Date(issued * 1000),
      expirationTime: new Date((issued + 300) * 1000),
      nonce,
      requestId: challengeId,
      statement:
        "Autoriza una sesion de Credora Passport para consultar actividad USDC. Sin transacciones ni gas.",
    });
  }
  async challenge(input: unknown, time: number) {
    const address = getAddress(validate(challengeInput, input).address);
    const nonce = randomBytes(16).toString("hex");
    const challengeId = id();
    const message = this.message(address, nonce, time, challengeId);
    await this.store.write([
      {
        put: row(
          key("CHALLENGE#" + challengeId),
          { address, nonce, issued: time, origin: this.url.origin, message },
          time + 300,
        ),
        expected: "missing",
      },
    ]);
    return json({ challengeId, message, expiresAt: iso(time + 300) });
  }
  async verify(req: Request, input: unknown, time: number) {
    const { challengeId, signature } = validate(verifyInput, input);
    const challengeKey = key("CHALLENGE#" + challengeId);
    const saved = await live(this.store, challengeKey, time);
    if (!saved) throw unauthorized();
    const value = challenge.parse(saved.data);
    if (
      value.origin !== this.url.origin ||
      value.issued > time ||
      time >= value.issued + 300 ||
      value.message !==
        this.message(value.address, value.nonce, value.issued, challengeId)
    )
      throw unauthorized();
    const address = await recoverMessageAddress({
      message: value.message,
      signature: signature as `0x${string}`,
    }).catch(() => undefined);
    if (address !== value.address) throw unauthorized();
    return this.start(
      req,
      {
        mode: "real",
        address,
        ownerKey: "REAL#" + digest("1:" + address.toLowerCase()),
      },
      time,
      [{ remove: challengeKey, expected: { version: saved.version } }],
    );
  }
}
