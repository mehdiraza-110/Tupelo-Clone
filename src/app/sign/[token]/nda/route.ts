import { getNdaFile } from "@/lib/engine";
import { fileResponse } from "@/lib/file-response";

/** The NDA PDF for this buyer's inquiry, shown inline on the signing page. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const f = await getNdaFile(token);
  if (!f) return new Response("Not found", { status: 404 });
  return fileResponse(f.key, f.name, "inline");
}
