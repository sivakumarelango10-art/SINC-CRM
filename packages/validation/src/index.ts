import {z} from "zod";
export const uuidSchema=z.string().uuid();
export const paginationSchema=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),search:z.string().trim().max(120).optional()});
const httpUrlSchema=z.string().trim().url().max(500).refine((value)=>{
 try{
  const protocol=new URL(value).protocol;
  return protocol==="https:"||protocol==="http:";
 }catch{
  return false;
 }
},"Website must use http:// or https://");
export const createCompanySchema=z.object({
 name:z.string().trim().min(1).max(180),
 domain:z.string().trim().max(180).optional(),
 industry:z.string().trim().max(100).optional(),
 website:httpUrlSchema.optional().or(z.literal("")),
 phone:z.string().trim().max(32).optional(),
 email:z.string().trim().email().max(254).optional().or(z.literal("")),
 description:z.string().trim().max(5000).optional()
});
export const createContactSchema=z.object({firstName:z.string().trim().min(1).max(100),lastName:z.string().trim().max(100).optional(),email:z.string().trim().email().max(254).optional().or(z.literal("")),phone:z.string().trim().max(32).optional(),companyId:uuidSchema.optional(),jobTitle:z.string().trim().max(120).optional(),source:z.string().trim().max(80).optional()});
export const createLeadSchema=z.object({name:z.string().trim().min(1).max(180),email:z.string().trim().email().max(254).optional().or(z.literal("")),phone:z.string().trim().max(32).optional(),source:z.string().trim().max(80).optional(),estimatedValue:z.number().nonnegative().max(1_000_000_000).optional()});
export const createDealSchema=z.object({title:z.string().trim().min(1).max(180),pipelineId:uuidSchema,stageId:uuidSchema,value:z.number().nonnegative().max(1_000_000_000),companyId:uuidSchema.optional(),leadId:uuidSchema.optional(),expectedClose:z.coerce.date().optional()});
export const createTaskSchema=z.object({title:z.string().trim().min(1).max(180),description:z.string().max(5000).optional(),priority:z.enum(["LOW","MEDIUM","HIGH","URGENT"]).default("MEDIUM"),dueAt:z.coerce.date().optional(),assignedToId:uuidSchema.optional()});
export const updateTaskStatusSchema=z.object({id:uuidSchema,status:z.enum(["TODO","IN_PROGRESS","DONE","CANCELLED"])});

export const createActivitySchema=z.object({type:z.enum(["NOTE","EMAIL","CALL","MEETING","SMS","WHATSAPP"]),subject:z.string().trim().min(1).max(180),body:z.string().trim().max(5000).optional(),contactId:uuidSchema.optional(),dealId:uuidSchema.optional(),occurredAt:z.coerce.date().optional()});

export * from "./env";
