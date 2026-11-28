import {describe,it,expect} from "vitest";
import {getRolePermissions,hasPermission} from "@sinc/permissions";
import {createCompanySchema,createContactSchema,createDealSchema,createLeadSchema,createTaskSchema,paginationSchema,updateTaskStatusSchema} from "@sinc/validation";
import {parsePaginationParams} from "./http/pagination";
describe("role permissions",()=>{
 it("allows sales to create contacts",()=>expect(hasPermission("sales","contacts.create")).toBe(true));
 it("does not allow viewers to create contacts",()=>expect(hasPermission("viewer","contacts.create")).toBe(false));
 it("does not allow sales to manage companies",()=>expect(hasPermission("sales","companies.manage")).toBe(false));
 it("allows managers to manage companies",()=>expect(hasPermission("manager","companies.manage")).toBe(true));
 it("allows marketing to create leads",()=>expect(hasPermission("marketing","leads.create")).toBe(true));
 it("allows sales to create deals",()=>expect(hasPermission("sales","deals.create")).toBe(true));
 it("does not allow marketing to manage deals",()=>expect(hasPermission("marketing","deals.manage")).toBe(false));
 it("keeps owner permissions explicit",()=>expect(getRolePermissions("owner")).toContain("settings.manage"));
});
describe("request validation",()=>{
 it("rejects a contact without a first name",()=>expect(createContactSchema.safeParse({firstName:""}).success).toBe(false));
 it("accepts a valid contact",()=>expect(createContactSchema.safeParse({firstName:"Asha",email:"asha@example.com"}).success).toBe(true));
 it("rejects a company without a name",()=>expect(createCompanySchema.safeParse({name:""}).success).toBe(false));
 it("accepts a company with a valid website",()=>expect(createCompanySchema.safeParse({name:"Northstar",website:"https://northstar.example"}).success).toBe(true));
 it("rejects an invalid lead email",()=>expect(createLeadSchema.safeParse({name:"Prospect",email:"not-an-email"}).success).toBe(false));
 it("accepts a valid lead",()=>expect(createLeadSchema.safeParse({name:"Prospect",email:"lead@example.com",estimatedValue:1000}).success).toBe(true));
 it("rejects a deal without a pipeline stage",()=>expect(createDealSchema.safeParse({title:"Opportunity",value:5000}).success).toBe(false));
 it("rejects a task without a title",()=>expect(createTaskSchema.safeParse({title:""}).success).toBe(false));
 it("accepts a valid task status transition",()=>expect(updateTaskStatusSchema.safeParse({id:"123e4567-e89b-42d3-a456-426614174000",status:"DONE"}).success).toBe(true));
 it("accepts a valid deal",()=>expect(createDealSchema.safeParse({title:"Opportunity",pipelineId:"123e4567-e89b-42d3-a456-426614174000",stageId:"123e4567-e89b-42d3-a456-426614174001",value:5000}).success).toBe(true));
 it("caps pagination at one hundred",()=>expect(paginationSchema.safeParse({page:1,limit:101}).success).toBe(false));
 it("rejects non-finite page numbers",()=>expect(parsePaginationParams(new URLSearchParams({page:"Infinity"})).success).toBe(false));
 it("uses safe defaults for missing pagination",()=>{const result=parsePaginationParams(new URLSearchParams());expect(result.success&&result.data.page).toBe(1);});
});
