"use client";

import { useEffect, useState, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { clearAuthSession, restoreAuthSession } from "../../lib/auth/auth-api";

export default function RequireWorkspaceSession({ children }: PropsWithChildren) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    restoreAuthSession()
      .then((session) => {
        if (!active) return;
        if (session?.accessToken) {
          setAuthorized(true);
          return;
        }

        clearAuthSession();
        const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      })
      .catch(() => {
        if (!active) return;
        // A temporary refresh/network failure is not proof that the user signed out.
        // Keep the current dashboard route; confirmed unauthenticated sessions still
        // redirect above when restoreAuthSession resolves to null.
        setAuthorized(true);
      });

    return () => {
      active = false;
    };
  }, [router]);

  return authorized ? children : null;
}
