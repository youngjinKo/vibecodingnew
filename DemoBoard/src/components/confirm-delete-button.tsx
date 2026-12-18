"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  id: number;
  message: string;
  label?: string;
  size?: "sm" | "xs";
};

/** 삭제 전 확인창을 띄우는 버튼 (Server Action 사용) */
export function ConfirmDeleteButton({ action, id, message, label = "삭제", size = "sm" }: Props) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" size={size}>
        <Trash2 />
        {label}
      </Button>
    </form>
  );
}
