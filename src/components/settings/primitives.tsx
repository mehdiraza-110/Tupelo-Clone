"use client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const SettingsCard = ({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children?: React.ReactNode }) => (
  <Card className="mb-4"><div className="flex items-start justify-between gap-4 p-5"><div><h2 className="text-sm font-semibold">{title}</h2>{description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}</div>{action}</div>{children && <div className="border-t p-5">{children}</div>}</Card>
);
export const PageTitle = ({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) => (
  <div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="text-sm text-muted-foreground">{description}</p>}</div>{action}</div>
);
export const SaveBar = ({ onSave, saved }: { onSave: () => void; saved: boolean }) => (
  <div className="mt-4 flex items-center justify-end gap-3">{saved && <span role="status" className="text-sm text-emerald-700">Saved</span>}<Button onClick={onSave}>Save</Button></div>
);
