import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {ContactsClient} from "@/components/contacts/contacts-client";
export default async function ContactsPage(){const {role}=await requireWorkspace();return <ContactsClient canCreate={hasPermission(role as Role,"contacts.create")}/>;}
