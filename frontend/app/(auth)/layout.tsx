import type { PropsWithChildren } from "react";
import AuthShell from "../../components/auth/AuthShell";

export default function AuthLayout({ children }: PropsWithChildren) {
  return <AuthShell>{children}</AuthShell>;
}
