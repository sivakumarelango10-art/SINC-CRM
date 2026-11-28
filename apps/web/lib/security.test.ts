import {describe,it,expect} from "vitest";
import {getRolePermissions,hasPermission} from "@sinc/permissions";
import {createContactSchema,paginationSchema} from "@sinc/validation";
describe("role permissions",()=>{
 it("allows sales to create contacts",()=>expect(hasPermission("sales","contacts.create")).toBe(true));
 it("does not allow viewers to create contacts",()=>expect(hasPermission("viewer","contacts.create")).toBe(false));
 it("does not allow marketing to manage deals",()=>expect(hasPermission("marketing","deals.manage")).toBe(false));
 it("keeps owner permissions explicit",()=>expect(getRolePermissions("owner")).toContain("settings.manage"));
});
describe("request validation",()=>{
 it("rejects a contact without a first name",()=>expect(createContactSchema.safeParse({firstName:""}).success).toBe(false));
 it("accepts a valid contact",()=>expect(createContactSchema.safeParse({firstName:"Asha",email:"asha@example.com"}).success).toBe(true));
 it("caps pagination at one hundred",()=>expect(paginationSchema.safeParse({page:1,limit:101}).success).toBe(false));
});
