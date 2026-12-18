"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/form-error";
import { createCommentAction } from "@/lib/actions";

export function CommentForm({ postId }: { postId: number }) {
  const [state, action, pending] = useActionState(createCommentAction, undefined);

  return (
    <form action={action} className="grid gap-2">
      <FormError message={state?.error} />
      <input type="hidden" name="postId" value={postId} />
      <Textarea
        name="content"
        placeholder="댓글을 입력하세요"
        maxLength={1000}
        defaultValue={state?.values?.content}
        required
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "등록 중..." : "댓글 등록"}
        </Button>
      </div>
    </form>
  );
}
