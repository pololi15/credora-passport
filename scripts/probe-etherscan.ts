import { createActivityLoader } from "@credora/activity";
import { USDC_CONTRACT } from "@credora/shared";

// A public token contract, used only as an index probe. Do not persist an owner or a report.
const key = process.env.ETHERSCAN_API_KEY;
if (!key) throw new Error("Falta la clave gratuita en el entorno local.");
const activity = await createActivityLoader(async () => key)({
  mode: "real",
  address: USDC_CONTRACT,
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
