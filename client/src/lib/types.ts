export interface ChatMessage {
  type: "message" | "system";
  name?: string;
  text: string;
  timestamp: number;
  socketId?: string;
}
