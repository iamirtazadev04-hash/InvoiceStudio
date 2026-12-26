"use client";

import { useEffect, useRef } from "react";
import { readLinkParams } from "./link-token";

/** Reads the email link's values once, then removes them from the address bar and history entry. */
export function useLinkParams(onRead: (params: URLSearchParams) => void) {
  const startedRef = useRef(false);

  useEffect(() => {
    // A new link pasted into this tab only changes the "#" part, which does not load the page again.
    const onHashChange = () => {
      if (new URLSearchParams(window.location.hash.slice(1)).has("token")) window.location.reload();
    };
    window.addEventListener("hashchange", onHashChange);

    // The token works once, so React's repeated development effect must not read it twice.
    if (!startedRef.current) {
      startedRef.current = true;
      const params = readLinkParams(window.location);
      if (window.location.search || window.location.hash) {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      onRead(params);
    }

    return () => window.removeEventListener("hashchange", onHashChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
