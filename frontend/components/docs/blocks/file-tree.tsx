import { cn } from "@/lib/utils";
import { FileIcon, FolderIcon, FolderOpenIcon } from "lucide-react";

type TreeNode =
  | { type: "file"; name: string; comment?: string }
  | { type: "dir"; name: string; comment?: string; children?: TreeNode[] };

interface FileTreeProps {
  nodes: TreeNode[];
  className?: string;
}

function TreeItem({
  node,
  depth = 0,
  isLast = false,
  prefix = "",
}: {
  node: TreeNode;
  depth?: number;
  isLast?: boolean;
  prefix?: string;
}) {
  const isDir = node.type === "dir";
  const connector = isLast ? "└─" : "├─";
  const childPrefix = prefix + (isLast ? "   " : "│  ");

  return (
    <>
      <div className="flex items-baseline gap-1.5 leading-relaxed">
        <span className="font-mono text-xs text-muted-foreground/40 select-none whitespace-pre">
          {prefix}{connector}
        </span>
        {isDir ? (
          <FolderOpenIcon className="h-3.5 w-3.5 text-sky-400/80 shrink-0 mb-[-2px]" />
        ) : (
          <FileIcon className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 mb-[-2px]" />
        )}
        <span
          className={cn(
            "font-mono text-sm",
            isDir ? "font-medium" : "text-muted-foreground",
          )}
        >
          {node.name}
        </span>
        {node.comment && (
          <span className="text-muted-foreground/40 text-xs font-mono">
            {" "}# {node.comment}
          </span>
        )}
      </div>
      {isDir &&
        node.children?.map((child, i) => (
          <TreeItem
            key={i}
            node={child}
            depth={depth + 1}
            isLast={i === (node.children?.length ?? 0) - 1}
            prefix={childPrefix}
          />
        ))}
    </>
  );
}

export function FileTree({ nodes, className }: FileTreeProps) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-muted/40 p-4 my-5 overflow-x-auto",
        className,
      )}
    >
      {nodes.map((node, i) => (
        <TreeItem
          key={i}
          node={node}
          isLast={i === nodes.length - 1}
        />
      ))}
    </div>
  );
}
