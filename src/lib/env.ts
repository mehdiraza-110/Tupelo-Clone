import "server-only";

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Signs unsubscribe links. Set APP_SECRET in production; the dev fallback is intentionally obvious. */
export function appSecret() {
  const s = process.env.APP_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("APP_SECRET must be set in production");
  return s ?? "dev-only-secret-change-me";
}
