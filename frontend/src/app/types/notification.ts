import { Family } from "./family";
import { User } from "./user";

type NotificationType = {
  notification_type: string;
  sender_details: User;
  family_details: Pick<Family, "id" | "family_name"> | null;
  connection_id: string | null;
  comment_message?: string;
  post_id?: number;
  id: number;
  timestamp: string;
  read: boolean;
};
export type { NotificationType };
