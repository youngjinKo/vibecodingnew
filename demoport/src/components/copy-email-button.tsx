"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyEmailButton({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="lg" onClick={copy} className="h-11 px-4">
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "복사됨" : "이메일 복사"}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "이메일 주소가 복사되었습니다" : ""}
      </span>
    </>
  );
}
