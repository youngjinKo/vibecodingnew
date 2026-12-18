"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createComment,
  createLocalUser,
  createPost,
  deleteComment,
  deletePost,
  findUserByUsername,
  getComment,
  getPost,
  updatePost,
} from "@/lib/db";
import { createSession, deleteSession, getCurrentUser } from "@/lib/session";

/** 오류 시 입력값을 돌려줘서 폼이 초기화돼도 다시 채워지도록 함 (비밀번호는 제외) */
export type FormState = { error?: string; values?: Record<string, string> } | undefined;

const USERNAME_RE = /^[a-zA-Z0-9_]{4,20}$/;

function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** 안전한 내부 경로만 허용 (오픈 리다이렉트 방지) */
function safeNext(next: string) {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/posts";
}

/* ---------- 인증 ---------- */

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const username = str(formData, "username");
  const password = (formData.get("password") as string) ?? "";
  const passwordConfirm = (formData.get("passwordConfirm") as string) ?? "";
  const nickname = str(formData, "nickname") || username;
  const fail = (error: string): FormState => ({
    error,
    values: { username, nickname: str(formData, "nickname") },
  });

  if (!USERNAME_RE.test(username)) {
    return fail("아이디는 영문/숫자/밑줄 4~20자로 입력하세요.");
  }
  if (password.length < 6) return fail("비밀번호는 6자 이상이어야 합니다.");
  if (password !== passwordConfirm) return fail("비밀번호가 일치하지 않습니다.");
  if (nickname.length > 20) return fail("닉네임은 20자 이하로 입력하세요.");
  if (await findUserByUsername(username)) return fail("이미 사용 중인 아이디입니다.");

  const hash = await bcrypt.hash(password, 10);
  const userId = await createLocalUser(username, hash, nickname);
  await createSession(userId);
  redirect("/posts");
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const username = str(formData, "username");
  const password = (formData.get("password") as string) ?? "";
  const next = safeNext(str(formData, "next"));

  const user = await findUserByUsername(username);
  if (!user?.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
    return { error: "아이디 또는 비밀번호가 올바르지 않습니다.", values: { username } };
  }
  await createSession(user.id);
  redirect(next);
}

export async function logout() {
  await deleteSession();
  redirect("/posts");
}

/* ---------- 게시글 ---------- */

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

function validatePost(title: string, content: string): string | null {
  if (!title) return "제목을 입력하세요.";
  if (title.length > 100) return "제목은 100자 이하로 입력하세요.";
  if (!content) return "내용을 입력하세요.";
  if (content.length > 10000) return "내용은 10,000자 이하로 입력하세요.";
  return null;
}

export async function createPostAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const title = str(formData, "title");
  const content = str(formData, "content");
  const err = validatePost(title, content);
  if (err) return { error: err, values: { title, content } };

  const id = await createPost(user.id, title, content);
  revalidatePath("/posts");
  redirect(`/posts/${id}`);
}

export async function updatePostAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const post = await getPost(id);
  if (!post) return { error: "게시글을 찾을 수 없습니다." };
  if (post.user_id !== user.id) return { error: "수정 권한이 없습니다." };

  const title = str(formData, "title");
  const content = str(formData, "content");
  const err = validatePost(title, content);
  if (err) return { error: err, values: { title, content } };

  await updatePost(id, title, content);
  revalidatePath("/posts");
  redirect(`/posts/${id}`);
}

export async function deletePostAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const post = await getPost(id);
  if (post && post.user_id === user.id) {
    await deletePost(id);
    revalidatePath("/posts");
  }
  redirect("/posts");
}

/* ---------- 댓글 ---------- */

export async function createCommentAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const postId = Number(formData.get("postId"));
  const content = str(formData, "content");
  if (!content) return { error: "댓글 내용을 입력하세요." };
  if (content.length > 1000) return { error: "댓글은 1,000자 이하로 입력하세요.", values: { content } };
  if (!(await getPost(postId))) return { error: "게시글을 찾을 수 없습니다." };

  await createComment(postId, user.id, content);
  revalidatePath(`/posts/${postId}`);
  return {};
}

export async function deleteCommentAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const comment = await getComment(id);
  if (comment && comment.user_id === user.id) {
    await deleteComment(id);
    revalidatePath(`/posts/${comment.post_id}`);
  }
}
