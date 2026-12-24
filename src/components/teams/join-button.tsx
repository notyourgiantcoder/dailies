"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const join = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const { id } = await api.join(code);
      router.push(`/teams/${id}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
      setIsBusy(false);
    }
  };
  return (
    <>
      <Button variant="solid" onClick={() => void join()} disabled={isBusy} className="mt-6 w-full">
        {isBusy ? "Joining…" : "Join the team"}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
    </>
  );
}
