import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CommentForm } from "@/components/comment-form";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { deleteCommentAction, deletePostAction } from "@/lib/actions";
import { getPost, incrementViews, listComments } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

export default async function PostDetailPage({ params }: PageProps<"/posts/[id]">) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isInteger(postId)) notFound();

  // 실제 페이지 방문일 때만 조회수 증가 (댓글 등록 후 재렌더링·프리페치는 제외)
  const h = await headers();
  if (!h.has("next-action") && !h.has("next-router-prefetch")) await incrementViews(postId);

  const [post, user, comments] = await Promise.all([
    getPost(postId),
    getCurrentUser(),
    listComments(postId),
  ]);
  if (!post) notFound();
  const isOwner = user?.id === post.user_id;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{post.title}</CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-foreground">{post.author}</span>
            <span>{formatDate(post.created_at)}</span>
            {new Date(post.updated_at).getTime() !== new Date(post.created_at).getTime() && (
              <span>(수정됨)</span>
            )}
            <span className="flex items-center gap-1">
              <Eye className="size-3.5" />
              {post.views}
            </span>
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="min-h-40 py-2 whitespace-pre-wrap leading-7">
          {post.content}
        </CardContent>
        <CardFooter className="justify-between gap-2">
          <Link href="/posts" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft />
            목록
          </Link>
          {isOwner && (
            <div className="flex gap-2">
              <Link
                href={`/posts/${post.id}/edit`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Pencil />
                수정
              </Link>
              <ConfirmDeleteButton
                action={deletePostAction}
                id={post.id}
                message="이 게시글을 삭제할까요?"
              />
            </div>
          )}
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>댓글 {comments.length}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {comments.length > 0 && (
            <ul className="grid gap-3">
              {comments.map((c) => (
                <li key={c.id} className="rounded-lg border bg-background p-3">
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span>
                      <strong>{c.author}</strong>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {formatDate(c.created_at)}
                      </span>
                    </span>
                    {user?.id === c.user_id && (
                      <ConfirmDeleteButton
                        action={deleteCommentAction}
                        id={c.id}
                        message="댓글을 삭제할까요?"
                        size="xs"
                      />
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{c.content}</p>
                </li>
              ))}
            </ul>
          )}

          {user ? (
            <CommentForm postId={post.id} />
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              댓글을 작성하려면{" "}
              <Link
                href={`/login?next=/posts/${post.id}`}
                className="font-medium text-foreground underline underline-offset-4"
              >
                로그인
              </Link>
              하세요.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
