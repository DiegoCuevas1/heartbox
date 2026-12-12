import { User } from "./user";

type Family = {
  id: number;
  family_name: string;
  family_description: string;
  invite_code: string | null;
  invites_remaining: number;
  invite_limit: number;
  members: User[];
  family_picture: string;
  is_creator?: boolean;
  member_count?: number;
};
export type { Family };
