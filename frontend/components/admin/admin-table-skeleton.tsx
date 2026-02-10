import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

interface SkeletonColumn {
  width: string;
  rounded?: boolean;
}

interface AdminTableSkeletonProps {
  headers: string[];
  columns: SkeletonColumn[];
  rows?: number;
}

export function AdminTableSkeleton({
  headers,
  columns,
  rows = 5,
}: AdminTableSkeletonProps) {
  return (
    <div className="border rounded-lg overflow-hidden flex-1">
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((header, i) => (
              <TableHead key={i} className={i === 0 && header === "" ? "w-[50px]" : ""}>
                {header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, i) => (
            <TableRow key={i}>
              {columns.map((col, j) => (
                <TableCell key={j}>
                  {col.width === "avatar" ? (
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-6 w-6 rounded-full" />
                      <Skeleton className="h-4 w-48" />
                    </div>
                  ) : (
                    <Skeleton
                      className={`h-${col.rounded ? "5" : "4"} ${col.width} ${
                        col.rounded ? "rounded-full" : ""
                      }`}
                    />
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
