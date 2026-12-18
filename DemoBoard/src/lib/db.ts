import "server-only";
import { neon } from "@neondatabase/serverless";

/**
 * Neon(PostgreSQL) 데이터베이스
 * 접속 정보: .env.local 의 DATABASE_URL
 * 테이블은 첫 쿼리 때 자동으로 생성됩니다 (CREATE TABLE IF NOT EXISTS).
 */
let client: ReturnType<typeof neon> | undefined;
function sql() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL 환경변수를 설정하세요 (.env.local).");
    client = neon(url);
  }
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id            SERIAL PRIMARY KEY,
     username      TEXT UNIQUE,
     password_hash TEXT,
     kakao_id      TEXT UNIQUE,
     nickname      TEXT NOT NULL,
     created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS posts (
     id         SERIAL PRIMARY KEY,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     title      TEXT NOT NULL,
     content    TEXT NOT NULL,
     views      INTEGER NOT NULL DEFAULT 0,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS comments (
     id         SERIAL PRIMARY KEY,
     post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     content    TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id)`,
];

const globalForDb = globalThis as unknown as { __demoboardSchema?: Promise<void> };

/** 스키마를 서버 프로세스당 한 번만 생성 */
function ensureSchema() {
  globalForDb.__demoboardSchema ??= (async () => {
    for (const stmt of SCHEMA) await sql().query(stmt);
  })().catch((e) => {
    globalForDb.__demoboardSchema = undefined; // 실패 시 다음 요청에서 재시도
    throw e;
  });
  return globalForDb.__demoboardSchema;
}

/** 파라미터 바인딩 쿼리 ($1, $2 ...) */
async function query<T>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  return (await sql().query(text, params)) as T[];
}

async function one<T>(text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await query<T>(text, params))[0];
}

/* ---------- 타입 ---------- */

export type User = {
  id: number;
  username: string | null;
  password_hash: string | null;
  kakao_id: string | null;
  nickname: string;
  created_at: Date;
};

export type PostListItem = {
  id: number;
  title: string;
  views: number;
  created_at: Date;
  author: string;
  comment_count: number;
};

export type Post = {
  id: number;
  user_id: number;
  title: string;
  content: string;
  views: number;
  created_at: Date;
  updated_at: Date;
  author: string;
};

export type Comment = {
  id: number;
  post_id: number;
  user_id: number;
  content: string;
  created_at: Date;
  author: string;
};

/* ---------- 사용자 ---------- */

export function findUserById(id: number) {
  return one<User>("SELECT * FROM users WHERE id = $1", [id]);
}

export function findUserByUsername(username: string) {
  return one<User>("SELECT * FROM users WHERE username = $1", [username]);
}

export function findUserByKakaoId(kakaoId: string) {
  return one<User>("SELECT * FROM users WHERE kakao_id = $1", [kakaoId]);
}

export async function createLocalUser(username: string, passwordHash: string, nickname: string) {
  const row = await one<{ id: number }>(
    "INSERT INTO users (username, password_hash, nickname) VALUES ($1, $2, $3) RETURNING id",
    [username, passwordHash, nickname],
  );
  return row!.id;
}

export async function createKakaoUser(kakaoId: string, nickname: string) {
  const row = await one<{ id: number }>(
    "INSERT INTO users (kakao_id, nickname) VALUES ($1, $2) RETURNING id",
    [kakaoId, nickname],
  );
  return row!.id;
}

/* ---------- 게시글 ---------- */

export async function listPosts(opts: { page: number; pageSize: number; q?: string }) {
  const { page, pageSize, q } = opts;
  const where = q ? "WHERE p.title ILIKE $1 OR p.content ILIKE $1" : "";
  const args: unknown[] = q ? [`%${q}%`] : [];
  const n = args.length;

  const [count, rows] = await Promise.all([
    one<{ c: number }>(`SELECT COUNT(*)::int AS c FROM posts p ${where}`, args),
    query<PostListItem>(
      `SELECT p.id, p.title, p.views, p.created_at, u.nickname AS author,
              (SELECT COUNT(*)::int FROM comments c WHERE c.post_id = p.id) AS comment_count
         FROM posts p JOIN users u ON u.id = p.user_id
         ${where}
         ORDER BY p.id DESC
         LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...args, pageSize, (page - 1) * pageSize],
    ),
  ]);

  return { rows, total: count?.c ?? 0 };
}

export function getPost(id: number) {
  return one<Post>(
    `SELECT p.*, u.nickname AS author
       FROM posts p JOIN users u ON u.id = p.user_id
      WHERE p.id = $1`,
    [id],
  );
}

export async function incrementViews(id: number) {
  await query("UPDATE posts SET views = views + 1 WHERE id = $1", [id]);
}

export async function createPost(userId: number, title: string, content: string) {
  const row = await one<{ id: number }>(
    "INSERT INTO posts (user_id, title, content) VALUES ($1, $2, $3) RETURNING id",
    [userId, title, content],
  );
  return row!.id;
}

export async function updatePost(id: number, title: string, content: string) {
  await query("UPDATE posts SET title = $1, content = $2, updated_at = now() WHERE id = $3", [
    title,
    content,
    id,
  ]);
}

export async function deletePost(id: number) {
  await query("DELETE FROM posts WHERE id = $1", [id]);
}

/* ---------- 댓글 ---------- */

export function listComments(postId: number) {
  return query<Comment>(
    `SELECT c.*, u.nickname AS author
       FROM comments c JOIN users u ON u.id = c.user_id
      WHERE c.post_id = $1
      ORDER BY c.id ASC`,
    [postId],
  );
}

export function getComment(id: number) {
  return one<Omit<Comment, "author">>("SELECT * FROM comments WHERE id = $1", [id]);
}

export async function createComment(postId: number, userId: number, content: string) {
  await query("INSERT INTO comments (post_id, user_id, content) VALUES ($1, $2, $3)", [
    postId,
    userId,
    content,
  ]);
}

export async function deleteComment(id: number) {
  await query("DELETE FROM comments WHERE id = $1", [id]);
}
