import { getBrandForHost } from "@/lib/queries";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

/** On a client's own domain (white-label), "/" is the login page, not the product's marketing site. */
export async function TenantRedirect() {
  await connection();
  const brand = await getBrandForHost((await headers()).get("host"));
  if (brand) redirect("/login");
  return null;
}
