import { AppLayoutWrapper } from "@/components/layout/app-layout-wrapper";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppLayoutWrapper>{children}</AppLayoutWrapper>;
}
