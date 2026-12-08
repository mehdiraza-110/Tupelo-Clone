"use client";
import { createContext, useContext } from "react";

export type AppUser = { id: string; name: string; email: string; initials: string; role: "admin" | "user"; platformAdmin: boolean };
export type AppData = {
  user: AppUser;
  stages: { companies: string[]; listings: string[]; inquiries: string[] };
  team: { id: string; name: string }[];
  badges: { tasks: number; unlocks: number };
};

const Ctx = createContext<AppData | null>(null);
export const AppDataProvider = ({ value, children }: { value: AppData; children: React.ReactNode }) => <Ctx value={value}>{children}</Ctx>;

export function useAppData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppData must be used inside the app shell");
  return v;
}
