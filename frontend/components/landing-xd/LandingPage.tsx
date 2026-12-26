"use client";

import dynamic from "next/dynamic";

const SourceLandingPage = dynamic(() => import("./react-source/App.jsx"), { ssr: false });

export default function LandingPage() {
  return <SourceLandingPage />;
}
