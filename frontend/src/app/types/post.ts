import { Category } from "./category";
import { Family } from "./family";
import { User } from "./user";
import { Comment } from "./comment";

type Post = {
  id: number;
  title: string;
  user: string;
  message: string;
  family_details: Pick<
    Family,
    "id" | "family_name" | "family_description" | "is_creator"
  >;
  datePosted: string;

  user_details: User;
  media_type?: "IMAGE" | "VIDEO" | null;
  media_url?: string | null;
  categories?: Category[];
  comments?: Comment[];
  comments_count: number;
  likes_count: number;
  is_liked: boolean;
};

export type { Post };
