"use client";

import { Show, UserButton } from "@clerk/nextjs";

export function Account() {
  return (
    <Show when="signed-in">
      <UserButton />
    </Show>
  );
}
