"use client";

import { useRouter } from "next/navigation";
import { logoutAuthUser } from "../../lib/auth/auth-api";
import { useConfirmation } from "../ui/ConfirmationProvider";
import { useToast } from "../ui/ToastProvider";

interface SignOutButtonProps {
  className?: string;
  label?: string;
}

export default function SignOutButton({
  className,
  label = "Sign out",
}: SignOutButtonProps) {
  const router = useRouter();
  const confirm = useConfirmation();
  const showToast = useToast();

  async function signOut() {
    const message =
      typeof window !== "undefined" && window.location.pathname === "/create"
        ? "Sign out? Unsaved invoice changes will be lost."
        : "Are you sure you want to sign out?";
    if (!await confirm({ title: "Sign out?", message, confirmLabel: "Sign out" })) return;
    await logoutAuthUser();
    showToast("You have been logged out successfully.", { type: "success" });
    router.replace("/login");
  }

  return (
    <button
      className={className}
      type="button"
      aria-label={label}
      title={label}
      onClick={() => void signOut()}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
    </button>
  );
}
