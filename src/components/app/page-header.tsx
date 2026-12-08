import { cn } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function PageHeader({ title, description, actions, back, className }: { title: React.ReactNode; description?: string; actions?: React.ReactNode; back?: string; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex items-center gap-3">
        {back && <Link href={back} aria-label="Back" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link>}
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-6 py-7 lg:px-8", className)}>{children}</div>;
}
