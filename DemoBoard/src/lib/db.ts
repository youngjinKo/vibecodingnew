import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * SQLite 데이터베이스 (Node.js 내장 node:sqlite 사용 – 별도 네이티브 모듈 불필요)
 * 데이터 파일: <프로젝트>/data/demoboard.db
 */
const globalForDb = globalThis as unknown as { __demoboardDb?: DatabaseSync };

function createDb() {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "demoboard.db"));

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT UNIQUE,
      password_hash TEXT,
      kakao_id      TEXT UNIQUE,
      nickname      TEXT NOT NULL,
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS posts (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title      TEXT NOT NULL,
      content    TEXT NOT NULL,
      views      INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content    TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
  `);
  return db;
}

export const db = globalForDb.__demoboardDb ?? createDb();
if (process.env.NODE_ENV !== "production") globalForDb.__demoboardDb = db;

/* ---------- 타입 ---------- */

export type User = {
  id: number;
  username: string | null;
  password_hash: string | null;
  kakao_id: string | null;
  nickname: string;
  created_at: string;
};

export type PostListItem = {
  id: number;
  title: string;
  views: number;
  created_at: string;
  author: string;
  comment_count: number;
};

export type Post = {
  id: number;
  user_id: number;
  title: string;
  content: string;
  views: number;
  created_at: string;
  updated_at: string;
  author: string;
};

export type Comment = {
  id: number;
  post_id: number;
  user_id: number;
  content: string;
  created_at: string;
  author: string;
};

/* ---------- 사용자 ---------- */

export function findUserById(id: number) {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) as User | undefined;
}

export function findUserByUsername(username: string) {
  return db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User | undefined;
}

export function findUserByKakaoId(kakaoId: string) {
  return db.prepare("SELECT * FROM users WHERE kakao_id = ?").get(kakaoId) as User | undefined;
}

export function createLocalUser(username: string, passwordHash: string, nickname: string) {
  const r = db
    .prepare("INSERT INTO users (username, password_hash, nickname) VALUES (?, ?, ?)")
    .run(username, passwordHash, nickname);
  return Number(r.lastInsertRowid);
}

export function createKakaoUser(kakaoId: string, nickname: string) {
  const r = db
    .prepare("INSERT INTO users (kakao_id, nickname) VALUES (?, ?)")
    .run(kakaoId, nickname);
  return Number(r.lastInsertRowid);
}

/* ---------- 게시글 ---------- */

export function listPosts(opts: { page: number; pageSize: number; q?: string }) {
  const { page, pageSize, q } = opts;
  const where = q ? "WHERE p.title LIKE ? OR p.content LIKE ?" : "";
  const args = q ? [`%${q}%`, `%${q}%`] : [];

  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM posts p ${where}`).get(...args) as { c: number }
  ).c;

  const rows = db
    .prepare(
      `SELECT p.id, p.title, p.views, p.created_at, u.nickname AS author,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
         FROM posts p JOIN users u ON u.id = p.user_id
         ${where}
         ORDER BY p.id DESC
         LIMIT ? OFFSET ?`,
    )
    .all(...args, pageSize, (page - 1) * pageSize) as PostListItem[];

  return { rows, total };
}

export function getPost(id: number) {
  return db
    .prepare(
      `SELECT p.*, u.nickname AS author
         FROM posts p JOIN users u ON u.id = p.user_id
        WHERE p.id = ?`,
    )
    .get(id) as Post | undefined;
}

export function incrementViews(id: number) {
  db.prepare("UPDATE posts SET views = views + 1 WHERE id = ?").run(id);
}

export function createPost(userId: number, title: string, content: string) {
  const r = db
    .prepare("INSERT INTO posts (user_id, title, content) VALUES (?, ?, ?)")
    .run(userId, title, content);
  return Number(r.lastInsertRowid);
}

export function updatePost(id: number, title: string, content: string) {
  db.prepare(
    "UPDATE posts SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?",
  ).run(title, content, id);
}

export function deletePost(id: number) {
  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
}

/* ---------- 댓글 ---------- */

export function listComments(postId: number) {
  return db
    .prepare(
      `SELECT c.*, u.nickname AS author
         FROM comments c JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.id ASC`,
    )
    .all(postId) as Comment[];
}

export function getComment(id: number) {
  return db.prepare("SELECT * FROM comments WHERE id = ?").get(id) as
    | Omit<Comment, "author">
    | undefined;
}

export function createComment(postId: number, userId: number, content: string) {
  db.prepare("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)").run(
    postId,
    userId,
    content,
  );
}

export function deleteComment(id: number) {
  db.prepare("DELETE FROM comments WHERE id = ?").run(id);
}
