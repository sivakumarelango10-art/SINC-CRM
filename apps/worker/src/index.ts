import {PrismaClient} from "@prisma/client";
const prisma=new PrismaClient();
const pollMs=Number(process.env.WORKER_POLL_MS??5000);
async function poll():Promise<void>{
 try{const queued=await prisma.workflowRun.count({where:{status:"queued"}});if(queued)console.info(`SINC worker: ${queued} queued workflow run(s); execution adapter not enabled.`);}
 catch(error){console.error("SINC worker poll failed:",error instanceof Error?error.message:"unknown error");}
}
async function main():Promise<void>{
 console.info("SINC CRM worker started.");const timer=setInterval(()=>void poll(),pollMs);await poll();
 const shutdown=async()=>{clearInterval(timer);await prisma.$disconnect();process.exit(0);};
 process.on("SIGINT",()=>void shutdown());process.on("SIGTERM",()=>void shutdown());
}
void main().catch(async error=>{console.error("SINC worker failed:",error);await prisma.$disconnect();process.exit(1);});
