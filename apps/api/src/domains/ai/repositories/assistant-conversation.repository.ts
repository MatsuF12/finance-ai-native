import { z } from "zod";
import type { Db } from "@/infra/db";
import type {
  AssistantConversation,
  AssistantConversationRepository,
  AssistantStoredMessage,
} from "@/domains/ai/ports/assistant-conversation-repository.port";

export function createAssistantConversationRepository(db: Db, userId: string): AssistantConversationRepository {
  return {
    async list() {
      return parseConversations(await db.query(LIST_SQL, [userId]));
    },
    async findById(id) {
      const [conversation] = parseConversations(await db.query(FIND_SQL, [userId, id]));
      return conversation ?? null;
    },
    async messagesOf(conversationId) {
      return parseMessages(await db.query(MESSAGES_SQL, [userId, conversationId]));
    },
    async recentMessages(conversationId, limit) {
      const newestFirst = parseMessages(await db.query(RECENT_SQL, [userId, conversationId, limit]));
      return newestFirst.reverse();
    },
    async saveExchange({ conversationId, title, userText, replyText }) {
      return db.withTransaction(async (tx) => {
        const id = conversationId ?? (await insertConversation(tx, userId, title));
        if (conversationId !== null) {
          const touched = await tx.query(TOUCH_SQL, [userId, id]);
          if (touched.length === 0) return null;
        }
        await tx.query(INSERT_MESSAGE_SQL, [userId, id, "user", userText]);
        await tx.query(INSERT_MESSAGE_SQL, [userId, id, "assistant", replyText]);
        return id;
      });
    },
    async remove(id) {
      return (await db.query(DELETE_ONE_SQL, [userId, id])).length > 0;
    },
    async removeAll() {
      return (await db.query(DELETE_ALL_SQL, [userId])).length;
    },
  };
}

async function insertConversation(db: Db, userId: string, title: string): Promise<string> {
  const [row] = z.array(z.object({ id: z.string() })).parse(await db.query(INSERT_CONVERSATION_SQL, [userId, title]));
  if (row === undefined) throw new Error('INSERT INTO "assistant_conversation" returned no row');
  return row.id;
}

const conversationRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

const messageRowSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  created_at: z.coerce.date(),
});

function parseConversations(rows: Record<string, unknown>[]): AssistantConversation[] {
  return z
    .array(conversationRowSchema)
    .parse(rows)
    .map((row) => ({ id: row.id, title: row.title, createdAt: row.created_at, updatedAt: row.updated_at }));
}

function parseMessages(rows: Record<string, unknown>[]): AssistantStoredMessage[] {
  return z
    .array(messageRowSchema)
    .parse(rows)
    .map((row) => ({ id: row.id, role: row.role, content: row.content, createdAt: row.created_at }));
}

const LIST_SQL = `SELECT id, title, created_at, updated_at FROM assistant_conversation
  WHERE user_id = $1 ORDER BY updated_at DESC, id DESC`;

const FIND_SQL = `SELECT id, title, created_at, updated_at FROM assistant_conversation
  WHERE user_id = $1 AND id = $2`;

const MESSAGES_SQL = `SELECT id, role, content, created_at FROM assistant_message
  WHERE user_id = $1 AND conversation_id = $2 ORDER BY created_at ASC, id ASC`;

const RECENT_SQL = `SELECT id, role, content, created_at FROM assistant_message
  WHERE user_id = $1 AND conversation_id = $2 ORDER BY created_at DESC, id DESC LIMIT $3`;

const INSERT_CONVERSATION_SQL = `INSERT INTO assistant_conversation (user_id, title) VALUES ($1, $2) RETURNING id`;

const TOUCH_SQL = `UPDATE assistant_conversation SET updated_at = now() WHERE user_id = $1 AND id = $2 RETURNING id`;

const INSERT_MESSAGE_SQL = `INSERT INTO assistant_message (user_id, conversation_id, role, content)
  VALUES ($1, $2, $3, $4)`;

const DELETE_ONE_SQL = `DELETE FROM assistant_conversation WHERE user_id = $1 AND id = $2 RETURNING id`;

const DELETE_ALL_SQL = `DELETE FROM assistant_conversation WHERE user_id = $1 RETURNING id`;
