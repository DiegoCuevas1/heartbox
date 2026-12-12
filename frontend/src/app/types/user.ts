import { Family } from "./family";

type User = {
  id: string;
  first_name: string;
  last_name: string;
  profile_picture: string;
  relationship?: string;
  families: Family[];
  connectionStatus?: string;
  isIncomingRequest?: boolean;
  connectionId?: string;
  connection_count?: number | null;
};
export type { User };
