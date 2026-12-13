import Image from "next/image";
import { Home } from "lucide-react";

import cellGroupImage from "@/assets/cell-group.jpg";
import PublicCellsList from "./PublicCellsList";
import { getPublicCells } from "@/lib/server/community";

export default function CellsSection() {
  const cells = getPublicCells();
  return (
    <section id="celulas" className="bg-background py-24">
      <div className="container mx-auto px-4">
        <div className="mx-auto mb-12 max-w-4xl text-center">
          <div className="mb-4 inline-flex items-center justify-center rounded-2xl bg-primary-light p-3">
            <Home className="h-8 w-8 text-primary" />
          </div>
          <h2 className="mb-4 text-primary">Celulas</h2>
          <p className="text-lg text-muted-foreground">
            Pequenos grupos durante a semana para comunhao, discipulado, cuidado e expansao missionaria da igreja.
          </p>
        </div>

        <div className="mx-auto mb-12 max-w-5xl overflow-hidden rounded-[32px] shadow-medium">
          <Image src={cellGroupImage} sizes="(min-width: 1056px) 1024px, calc(100vw - 32px)" alt="Reuniao de celula da igreja" className="h-72 w-full object-cover" />
        </div>

        <PublicCellsList cells={cells} />
      </div>
    </section>
  );
}
