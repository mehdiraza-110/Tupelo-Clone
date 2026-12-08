import { PageBody } from "@/components/app/page-header";
import { ContactsTable } from "@/components/lists/contacts-table";
import { requireUser } from "@/lib/auth";
import { getContactTypes, listContacts } from "@/lib/queries";

export const metadata = { title: "Contacts" };
export default async function Page() {
  const user = await requireUser();
  const [rows, types] = await Promise.all([listContacts(user), getContactTypes(user.orgId)]);
  return <PageBody><ContactsTable rows={rows} types={types} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
