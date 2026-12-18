"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/form-error";
import { createPostAction, updatePostAction } from "@/lib/actions";

type Props = {
  post?: { id: number; title: string; content: string };
};

export function PostForm({ post }: Props) {
  const [state, action, pending] = useActionState(
    post ? updatePostAction : createPostAction,
    undefined,
  );

  return (
    <form action={action} className="grid gap-4">
      <FormError message={state?.error} />
      {post && <input type="hidden" name="id" value={post.id} />}
      <div className="grid gap-2">
        <Label htmlFor="title">제목</Label>
        <Input id="title" name="title" defaultValue={state?.values?.title ?? post?.title} maxLength={100} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="content">내용</Label>
        <Textarea
          id="content"
          name="content"
          defaultValue={state?.values?.content ?? post?.content}
          className="min-h-72"
          maxLength={10000}
          required
        />
      </div>
      <div className="flex justify-end gap-2">
        <Link
          href={post ? `/posts/${post.id}` : "/posts"}
          className={buttonVariants({ variant: "outline" })}
        >
          취소
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? "저장 중..." : post ? "수정하기" : "등록하기"}
        </Button>
      </div>
    </form>
  );
}
