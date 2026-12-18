"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/form-error";
import { login, signup } from "@/lib/actions";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="grid gap-4">
      <FormError message={state?.error ?? initialError} />
      <input type="hidden" name="next" value={next ?? "/posts"} />
      <div className="grid gap-2">
        <Label htmlFor="username">아이디</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          defaultValue={state?.values?.username}
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">비밀번호</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "로그인 중..." : "로그인"}
      </Button>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);

  return (
    <form action={action} className="grid gap-4">
      <FormError message={state?.error} />
      <div className="grid gap-2">
        <Label htmlFor="username">아이디</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          placeholder="영문/숫자/밑줄 4~20자"
          defaultValue={state?.values?.username}
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="nickname">닉네임 (선택)</Label>
        <Input
          id="nickname"
          name="nickname"
          placeholder="비워두면 아이디로 표시"
          defaultValue={state?.values?.nickname}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">비밀번호</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="6자 이상"
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="passwordConfirm">비밀번호 확인</Label>
        <Input
          id="passwordConfirm"
          name="passwordConfirm"
          type="password"
          autoComplete="new-password"
          required
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "가입 중..." : "회원가입"}
      </Button>
    </form>
  );
}
