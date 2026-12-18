import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PostForm } from "@/components/post-form";
import { getPost } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

export default async function EditPostPage({ params }: PageProps<"/posts/[id]/edit">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/posts/${id}/edit`);

  const post = await getPost(Number(id));
  if (!post) notFound();
  if (post.user_id !== user.id) redirect(`/posts/${id}`);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">글 수정</CardTitle>
      </CardHeader>
      <CardContent>
        <PostForm post={{ id: post.id, title: post.title, content: post.content }} />
      </CardContent>
    </Card>
  );
}
