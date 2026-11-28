"use client";
import type { ReactNode } from "react";
import PaginatedList from "@/components/common/PaginatedList";

import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  emptyMessage?: string;
  resetKey?:string;
  paginationLabel?:string;
}

export default function DataTable<T>({
  columns,
  data,
  emptyMessage = "Nenhum registro encontrado.",
  resetKey,
  paginationLabel="Registros",
}: DataTableProps<T>) {
  return (
    <PaginatedList items={data} label={paginationLabel} resetKey={resetKey}>{pageData=><>
      <div className="space-y-3 md:hidden">
        {data.length === 0 ? <Card className="p-5 text-center text-sm text-muted-foreground">{emptyMessage}</Card> :
          <ul className="space-y-3" aria-label="Cadastros encontrados">{pageData.map((row, rowIndex) => <li key={rowIndex}>
            <Card className="p-4"><dl className="space-y-3">{columns.map((column, index) => <div key={index} className="min-w-0 space-y-1 break-words">
              <dt className="text-xs font-medium text-muted-foreground">{column.header}</dt>
              <dd className="text-sm [&>button]:w-full">{column.cell(row)}</dd>
            </div>)}</dl></Card>
          </li>)}</ul>}
      </div>
    <Card className="hidden min-w-0 md:block">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column, index) => (
              <TableHead key={index} className={column.className}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="py-8 text-center text-muted-foreground">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            pageData.map((row, rowIndex) => (
              <TableRow key={rowIndex}>
                {columns.map((column, colIndex) => (
                  <TableCell key={colIndex} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
    </>}</PaginatedList>
  );
}
