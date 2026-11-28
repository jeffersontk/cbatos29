"use client";
import Link from "next/link";
import { Home, MapPin, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PaginatedList from "@/components/common/PaginatedList";
import type { CommunityCell } from "@/lib/community/types";
export default function PublicCellsList({cells}:{cells:CommunityCell[]}) {
return <PaginatedList items={cells} label="Células disponíveis">{pageItems=><div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {!cells.length && <p className="col-span-full text-center text-muted-foreground">Em breve, consulte aqui as células disponíveis. Entre em contato com a igreja para saber mais.</p>}
          {pageItems.map((cell) => (
            <Card key={cell.id} className="border-border/70 transition-smooth hover:shadow-medium">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Home className="h-5 w-5 text-primary" />
                  {cell.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  <span>{cell.neighborhood}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>
                    {cell.members + cell.familyCount} pessoas • {cell.vacancies} vagas
                  </span>
                </div>
                <p>{cell.leaders}</p>
                <p>{cell.schedule}</p>
                <Button asChild className="w-full" size="sm">
                  <Link href="/login">Demonstrar interesse</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>}</PaginatedList>;
}
