import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Props {
  label: string;
  head: string[];
  rows: ReactNode[][];
}

/** A table that wraps its text instead of scrolling; the first cell heads its row. */
export function DataTable({ label, head, rows }: Props) {
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          {head.map((cell) => (
            <TableHead key={cell} className="caption-mono h-auto py-2 whitespace-normal text-muted-foreground">
              {cell}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, i) => (
          <TableRow key={i}>
            {row.map((cell, j) =>
              j === 0 ? (
                <th key={j} scope="row" className="p-2 text-left align-top font-normal wrap-anywhere">
                  {cell}
                </th>
              ) : (
                <TableCell key={j} className="align-top whitespace-normal text-muted-foreground wrap-anywhere">
                  {cell}
                </TableCell>
              ),
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
