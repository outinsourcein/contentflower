export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PlanStatus = "trialing" | "active" | "past_due" | "canceled";
export type WorkspaceRole = "owner" | "member";
export type SocialPlatform = "linkedin" | "x";
export type PostStatus = "generating" | "ready" | "failed";
export type VariantStatus =
  | "draft"
  | "scheduled"
  | "processing"
  | "published"
  | "failed";

export interface Database {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          plan_status: PlanStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          plan_status?: PlanStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          plan_status?: PlanStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      workspace_members: {
        Row: {
          workspace_id: string;
          user_id: string;
          role: WorkspaceRole;
        };
        Insert: {
          workspace_id: string;
          user_id: string;
          role?: WorkspaceRole;
        };
        Update: {
          workspace_id?: string;
          user_id?: string;
          role?: WorkspaceRole;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_configs: {
        Row: {
          id: string;
          workspace_id: string;
          client_id: string | null;
          brand_name: string;
          tone_of_voice: string;
          target_audience: string;
          forbidden_words: string[];
          linkedin_guidelines: string;
          x_guidelines: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          client_id?: string | null;
          brand_name?: string;
          tone_of_voice?: string;
          target_audience?: string;
          forbidden_words?: string[];
          linkedin_guidelines?: string;
          x_guidelines?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          client_id?: string | null;
          brand_name?: string;
          tone_of_voice?: string;
          target_audience?: string;
          forbidden_words?: string[];
          linkedin_guidelines?: string;
          x_guidelines?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_configs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      social_accounts: {
        Row: {
          id: string;
          workspace_id: string;
          client_id: string | null;
          platform: SocialPlatform;
          platform_user_id: string;
          account_name: string | null;
          access_token: string;
          refresh_token: string | null;
          token_expires_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          client_id?: string | null;
          platform: SocialPlatform;
          platform_user_id: string;
          account_name?: string | null;
          access_token: string;
          refresh_token?: string | null;
          token_expires_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          client_id?: string | null;
          platform?: SocialPlatform;
          platform_user_id?: string;
          account_name?: string | null;
          access_token?: string;
          refresh_token?: string | null;
          token_expires_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "social_accounts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      posts: {
        Row: {
          id: string;
          workspace_id: string;
          client_id: string | null;
          source_idea: string;
          status: PostStatus;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          client_id?: string | null;
          source_idea: string;
          status?: PostStatus;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          client_id?: string | null;
          source_idea?: string;
          status?: PostStatus;
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      post_variants: {
        Row: {
          id: string;
          post_id: string;
          workspace_id: string;
          social_account_id: string | null;
          platform: SocialPlatform;
          content: string;
          status: VariantStatus;
          scheduled_at: string | null;
          published_at: string | null;
          external_post_id: string | null;
          error_message: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          workspace_id: string;
          social_account_id?: string | null;
          platform: SocialPlatform;
          content: string;
          status?: VariantStatus;
          scheduled_at?: string | null;
          published_at?: string | null;
          external_post_id?: string | null;
          error_message?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          post_id?: string;
          workspace_id?: string;
          social_account_id?: string | null;
          platform?: SocialPlatform;
          content?: string;
          status?: VariantStatus;
          scheduled_at?: string | null;
          published_at?: string | null;
          external_post_id?: string | null;
          error_message?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_variants_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_variants_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_variants_social_account_id_fkey";
            columns: ["social_account_id"];
            isOneToOne: false;
            referencedRelation: "social_accounts";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_workspace_member: {
        Args: { ws: string };
        Returns: boolean;
      };
      claim_due_variants: {
        Args: { batch_limit?: number };
        Returns: {
          variant_id: string;
          post_id: string;
          workspace_id: string;
          platform: SocialPlatform;
          content: string;
          social_account_id: string | null;
          platform_user_id: string | null;
          access_token: string | null;
          refresh_token: string | null;
          token_expires_at: string | null;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
