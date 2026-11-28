import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const rawPollMs = Number(process.env.WORKER_POLL_MS ?? 5000);
const pollMs = Number.isFinite(rawPollMs) && rawPollMs >= 1000 ? rawPollMs : 5000;
let polling = false;

async function poll(): Promise<void> {
  if (polling) return;
  polling = true;
  try {
    const queued = await prisma.workflowRun.count({ where: { status: "queued" } });
    if (queued) {
      console.info(`SINC worker: ${queued} queued workflow run(s); execution adapter not enabled.`);
    }
  } catch (error) {
    console.error("SINC worker poll failed:", error instanceof Error ? error.message : "unknown error");
  } finally {
    polling = false;
  }
}

async function main(): Promise<void> {
  console.info("SINC CRM worker started.");
  const timer = setInterval(() => void poll(), pollMs);
  await poll();
  const shutdown = async () => {
    clearInterval(timer);
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void main().catch(async (error) => {
  console.error("SINC worker failed:", error);
  await prisma.$disconnect();
  process.exit(1);
});
