import type { ReactNode } from "react";
import { type InvoiceRow, naira } from "@/api/billing";
import { InvoiceStatusBadge } from "./invoice-view";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ordo/ui/components/table";
import { formatDate } from "@/lib/format";

export const INVOICE_LINK = "font-mono text-[13px] font-medium underline-offset-4 hover:underline";

export function InvoiceTable({
  rows,
  link,
  showSchool,
}: {
  rows: InvoiceRow[];
  link: (row: InvoiceRow) => ReactNode;
  showSchool?: boolean;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Invoice</TableHead>
          {showSchool && <TableHead>School</TableHead>}
          <TableHead>Issued</TableHead>
          <TableHead>Due</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Balance</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.number}>
            <TableCell>{link(row)}</TableCell>
            {showSchool && <TableCell>{row.school.name}</TableCell>}
            <TableCell>{formatDate(row.issued_on)}</TableCell>
            <TableCell>{formatDate(row.due_on)}</TableCell>
            <TableCell className="text-right tabular-nums">{naira(row.total_kobo)}</TableCell>
            <TableCell className="text-right tabular-nums">
              {row.status === "void" ? naira(0) : naira(row.balance_kobo)}
            </TableCell>
            <TableCell>
              <InvoiceStatusBadge invoice={row} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
