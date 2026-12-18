import Link from "next/link";
import { PenLine, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listPosts } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

export default async function PostsPage({ searchParams }: PageProps<"/posts">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const user = await getCurrentUser();
  const { rows, total } = await listPosts({ page, pageSize: PAGE_SIZE, q: q || undefined });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `/posts?${s}` : "/posts";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">자유게시판</CardTitle>
        <CardDescription>전체 {total}개의 글</CardDescription>
        <CardAction>
          <Link
            href={user ? "/posts/new" : "/login?next=/posts/new"}
            className={buttonVariants({ size: "sm" })}
          >
            <PenLine />
            글쓰기
          </Link>
        </CardAction>
      </CardHeader>

      <CardContent className="grid gap-4">
        <form action="/posts" className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder="제목 또는 내용 검색" className="max-w-xs" />
          <Button type="submit" variant="outline" size="sm">
            <Search />
            검색
          </Button>
          {q && (
            <Link href="/posts" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              초기화
            </Link>
          )}
        </form>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16 text-center">번호</TableHead>
              <TableHead>제목</TableHead>
              <TableHead className="w-28">작성자</TableHead>
              <TableHead className="hidden w-28 sm:table-cell">작성일</TableHead>
              <TableHead className="w-16 text-center">조회</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  {q ? "검색 결과가 없습니다." : "아직 게시글이 없습니다. 첫 글을 작성해 보세요!"}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((post) => (
                <TableRow key={post.id}>
                  <TableCell className="text-center text-muted-foreground">{post.id}</TableCell>
                  <TableCell className="max-w-0">
                    <Link
                      href={`/posts/${post.id}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {post.title}
                      {post.comment_count > 0 && (
                        <span className="ml-1 text-xs text-primary">[{post.comment_count}]</span>
                      )}
                    </Link>
                  </TableCell>
                  <TableCell className="truncate">{post.author}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {formatDate(post.created_at, false)}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">{post.views}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <nav className="flex justify-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <Link
                key={p}
                href={pageHref(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: p === page ? "default" : "outline", size: "sm" }),
                  "w-9",
                )}
              >
                {p}
              </Link>
            ))}
          </nav>
        )}
      </CardContent>
    </Card>
  );
}
