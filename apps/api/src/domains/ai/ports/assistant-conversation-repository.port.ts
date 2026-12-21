export interface AssistantConversation {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssistantStoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
}

export interface NewExchange {
  conversationId: string | null;
  title: string;
  userText: string;
  replyText: string;
}

export interface AssistantConversationRepository {
  list(): Promise<AssistantConversation[]>;
  findById(id: string): Promise<AssistantConversation | null>;
  messagesOf(conversationId: string): Promise<AssistantStoredMessage[]>;
  recentMessages(conversationId: string, limit: number): Promise<AssistantStoredMessage[]>;
  saveExchange(exchange: NewExchange): Promise<string | null>;
  remove(id: string): Promise<boolean>;
  removeAll(): Promise<number>;
}
