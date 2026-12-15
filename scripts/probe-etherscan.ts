import { createActivityLoader } from "@credora/activity";

// The public Uniswap V3 USDC/WETH pool is a transfer participant. The token
// contract itself emits Transfer logs but need not receive any USDC.
const key = process.env.ETHERSCAN_API_KEY;
if (!key) throw new Error("Falta la clave gratuita en el entorno local.");
const activity = await createActivityLoader(async () => key)({
  mode: "real",
  address: "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640",
  asOf: new Date(),
});
console.log(
  JSON.stringify({
    utc: activity.coverage.fetchedAt,
    provider: activity.coverage.provider,
    coverage: activity.coverage.status,
    pages: activity.coverage.pageCount,
    eventCount: activity.metrics.eventCount,
    publicContractProbe: true,
  }),
);
if (activity.metrics.eventCount === 0)
  throw new Error(
    "El proveedor respondió, pero esta consulta no verificó actividad no vacía.",
  );
