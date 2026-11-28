import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardTitle } from "@/components/ui/card";

type KpiCardProps = {
  title: string;
  value: string;
  helper: string;
  icon: LucideIcon;
};

export default function KpiCard({ title, value, helper, icon: Icon }: KpiCardProps) {
  return (
    <Card className="min-w-0 border-border/70 bg-card/90">
      <CardContent className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 p-4 sm:p-5">
        <CardTitle className="text-sm font-medium leading-snug text-muted-foreground">{title}</CardTitle>
        <div className="row-span-2 rounded-xl bg-primary/10 p-2.5 text-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="break-words text-3xl font-semibold tracking-tight text-foreground">{value}</p>
        <p className="col-span-2 mt-1 text-sm leading-relaxed text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  );
}
