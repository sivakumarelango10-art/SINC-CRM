import {requireWorkspace} from "@/lib/auth/require-workspace";
import {ContactsClient} from "@/components/contacts/contacts-client";
export default async function ContactsPage(){await requireWorkspace();return <ContactsClient/>;}
