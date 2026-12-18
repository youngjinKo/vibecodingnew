import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PostForm } from "@/components/post-form";
import { getCurrentUser } from "@/lib/session";

export default async function NewPostPage() {
  if (!(await getCurrentUser())) redirect("/login?next=/posts/new");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">글쓰기</CardTitle>
      </CardHeader>
      <CardContent>
        <PostForm />
      </CardContent>
    </Card>
  );
}
