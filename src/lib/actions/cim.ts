"use server";
import { generateCimFor } from "@/lib/cim-service";
import { allow } from "@/lib/rate-limit";
import { fail, ok, ownCompany, requireUser } from "./guard";

/** Generates a draft CIM PDF and saves it into the company's data room ("CIM" folder). */
export async function generateCim(companyId: string) {
  const user = await requireUser();
  const company = await ownCompany(user, companyId);
  if (!company) return fail("Company not found");
  if (!(await allow(`cim:${user.id}`, 5, 3600))) return fail("You've generated several CIMs in the last hour. Try again later.");
  try {
    const r = await generateCimFor(user, company);
    return ok(r);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Couldn't generate the CIM.");
  }
}
