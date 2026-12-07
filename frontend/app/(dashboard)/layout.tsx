import type { PropsWithChildren } from "react";
import RequireWorkspaceSession from "../../components/auth/RequireWorkspaceSession";

export default function DashboardLayout({ children }: PropsWithChildren) {
  return <RequireWorkspaceSession>{children}</RequireWorkspaceSession>;
}
