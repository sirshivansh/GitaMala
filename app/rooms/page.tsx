"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { LiveChantRooms } from "@/components/LiveChantRooms";
import { useGitaMalaSession } from "@/hooks/useGitaMalaSession";

export default function RoomsPage() {
  const session = useGitaMalaSession();

  return (
    <AppShell session={session}>
      <LiveChantRooms />
    </AppShell>
  );
}
