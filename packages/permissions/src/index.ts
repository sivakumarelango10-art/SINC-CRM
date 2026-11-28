export type Permission = "contacts.view"|"contacts.create"|"contacts.update"|"contacts.delete"|"companies.view"|"companies.manage"|"leads.view"|"leads.create"|"leads.assign"|"leads.manage"|"deals.view"|"deals.create"|"deals.manage"|"tasks.view"|"tasks.manage"|"reports.view"|"reports.export"|"members.invite"|"members.manage"|"settings.manage"|"billing.manage";
export type Role = "owner"|"admin"|"manager"|"sales"|"marketing"|"support"|"finance"|"viewer";
const permissions:Record<Role,readonly Permission[]> = {
 owner:["contacts.view","contacts.create","contacts.update","contacts.delete","companies.view","companies.manage","leads.view","leads.create","leads.assign","leads.manage","deals.view","deals.create","deals.manage","tasks.view","tasks.manage","reports.view","reports.export","members.invite","members.manage","settings.manage","billing.manage"],
 admin:["contacts.view","contacts.create","contacts.update","contacts.delete","companies.view","companies.manage","leads.view","leads.create","leads.assign","leads.manage","deals.view","deals.create","deals.manage","tasks.view","tasks.manage","reports.view","reports.export","members.invite","members.manage","settings.manage"],
 manager:["contacts.view","contacts.create","contacts.update","companies.view","companies.manage","leads.view","leads.create","leads.assign","leads.manage","deals.view","deals.create","deals.manage","tasks.view","tasks.manage","reports.view","reports.export"],
 sales:["contacts.view","contacts.create","contacts.update","companies.view","leads.view","leads.create","deals.view","deals.create","tasks.view","tasks.manage","reports.view"],
 marketing:["contacts.view","leads.view","leads.create","reports.view"], support:["contacts.view","tasks.view","tasks.manage"],
 finance:["contacts.view","companies.view","deals.view","reports.view","reports.export","billing.manage"],
 viewer:["contacts.view","companies.view","leads.view","deals.view","tasks.view","reports.view"]
};
export function hasPermission(role:Role,permission:Permission):boolean{return permissions[role]?.includes(permission)??false;}
export function getRolePermissions(role:Role):readonly Permission[]{return permissions[role]??[];}
