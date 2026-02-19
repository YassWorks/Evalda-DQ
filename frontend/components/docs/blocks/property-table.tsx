import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type FieldRequired = "required" | "optional";

interface FieldRow {
  name: string;
  type: string;
  required?: FieldRequired;
  description: string;
}

interface PropertyTableProps {
  fields: FieldRow[];
  className?: string;
}

export function PropertyTable({ fields, className }: PropertyTableProps) {
  return (
    <div
      className={cn(
        "my-5 rounded-lg border overflow-hidden text-sm",
        className,
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/60">
            <tr>
              <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Field
              </th>
              <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Type
              </th>
              <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden sm:table-cell">
                Required
              </th>
              <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Description
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {fields.map((field) => (
              <tr key={field.name} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-mono text-xs font-medium whitespace-nowrap">
                  {field.name}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-sky-600 dark:text-sky-400 whitespace-nowrap">
                  {field.type}
                </td>
                <td className="px-4 py-3 hidden sm:table-cell">
                  {field.required === "required" ? (
                    <Badge variant="default" className="text-[10px] h-4 px-1.5">
                      required
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-muted-foreground">
                      optional
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground text-xs leading-relaxed">
                  {field.description}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
