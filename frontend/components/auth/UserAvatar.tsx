"use client";

import { useState } from "react";

interface UserAvatarProps {
  name: string;
  photoURL?: string;
  className: string;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  return (words[0]?.slice(0, 2) || "?").toUpperCase();
}

export default function UserAvatar({ name, photoURL, className }: UserAvatarProps) {
  const [failedPhotoURL, setFailedPhotoURL] = useState<string>();

  if (photoURL && failedPhotoURL !== photoURL) {
    return (
      <img
        src={photoURL}
        alt={name}
        className={className}
        referrerPolicy="no-referrer"
        onError={() => setFailedPhotoURL(photoURL)}
      />
    );
  }

  return (
    <span
      className={className}
      role="img"
      aria-label={name}
      title={name}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        flexShrink: 0,
        background: "#e8ddc4",
        color: "#352d20",
        fontSize: "0.72em",
        fontWeight: 700,
      }}
    >
      {getInitials(name)}
    </span>
  );
}
