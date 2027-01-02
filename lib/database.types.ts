export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      candidates: {
        Row: {
          color_hex: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          party_coalition: string | null
        }
        ComputedFields: never
        Insert: {
          color_hex?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          party_coalition?: string | null
        }
        Update: {
          color_hex?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          party_coalition?: string | null
        }
        Relationships: []
      }
      community_options: {
        Row: {
          color_hex: string
          community_poll_id: string
          display_order: number
          external_percentage: number | null
          id: string
          label: string
          votes_count: number
        }
        ComputedFields: never
        Insert: {
          color_hex: string
          community_poll_id: string
          display_order?: number
          external_percentage?: number | null
          id?: string
          label: string
          votes_count?: number
        }
        Update: {
          color_hex?: string
          community_poll_id?: string
          display_order?: number
          external_percentage?: number | null
          id?: string
          label?: string
          votes_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_options_community_poll_id_fkey"
            columns: ["community_poll_id"]
            isOneToOne: false
            referencedRelation: "community_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      community_polls: {
        Row: {
          badge_label: string | null
          ends_at: string | null
          external_source: string | null
          external_total_votes: number | null
          external_url: string | null
          starts_at: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_featured: boolean
          question: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          badge_label?: string | null
          ends_at?: string | null
          external_source?: string | null
          external_total_votes?: number | null
          external_url?: string | null
          starts_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          question: string
          slug: string
        }
        Update: {
          badge_label?: string | null
          ends_at?: string | null
          external_source?: string | null
          external_total_votes?: number | null
          external_url?: string | null
          starts_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          question?: string
          slug?: string
        }
        Relationships: []
      }
      community_vote_stats: {
        Row: {
          age_range: string | null
          community_poll_id: string
          district_id: string | null
          option_id: string
          votes: number
        }
        ComputedFields: never
        Insert: {
          age_range?: string | null
          community_poll_id: string
          district_id?: string | null
          option_id: string
          votes?: number
        }
        Update: {
          age_range?: string | null
          community_poll_id?: string
          district_id?: string | null
          option_id?: string
          votes?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_vote_stats_community_poll_id_fkey"
            columns: ["community_poll_id"]
            isOneToOne: false
            referencedRelation: "community_polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_vote_stats_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_vote_stats_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "community_options"
            referencedColumns: ["id"]
          },
        ]
      }
      community_votes: {
        Row: {
          age_range: string | null
          community_poll_id: string
          created_at: string
          detected_city: string | null
          detected_country: string | null
          device_hash: string
          district_id: string | null
          id: string
          ip_hash: string | null
          option_id: string
        }
        ComputedFields: never
        Insert: {
          age_range?: string | null
          community_poll_id: string
          created_at?: string
          detected_city?: string | null
          detected_country?: string | null
          device_hash: string
          district_id?: string | null
          id?: string
          ip_hash?: string | null
          option_id: string
        }
        Update: {
          age_range?: string | null
          community_poll_id?: string
          created_at?: string
          detected_city?: string | null
          detected_country?: string | null
          device_hash?: string
          district_id?: string | null
          id?: string
          ip_hash?: string | null
          option_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_votes_community_poll_id_fkey"
            columns: ["community_poll_id"]
            isOneToOne: false
            referencedRelation: "community_polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_votes_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_votes_option_id_community_poll_id_fkey"
            columns: ["option_id", "community_poll_id"]
            isOneToOne: false
            referencedRelation: "community_options"
            referencedColumns: ["id", "community_poll_id"]
          },
        ]
      }
      districts: {
        Row: {
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id: string
          name: string
          slug: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      poll_results: {
        Row: {
          candidate_id: string | null
          custom_label: string | null
          id: string
          percentage: number
          poll_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          custom_label?: string | null
          id?: string
          percentage: number
          poll_id: string
        }
        Update: {
          candidate_id?: string | null
          custom_label?: string | null
          id?: string
          percentage?: number
          poll_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_results_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_results_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          category: string
          created_at: string
          district_id: string
          id: string
          locality: string | null
          margin_of_error: string | null
          methodology: string | null
          office_type: string
          pollster: string
          publish_date: string
          sample_size: number | null
          source_url: string | null
          status: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          district_id: string
          id?: string
          locality?: string | null
          margin_of_error?: string | null
          methodology?: string | null
          office_type?: string
          pollster: string
          publish_date: string
          sample_size?: number | null
          source_url?: string | null
          status?: string
          title?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          district_id?: string
          id?: string
          locality?: string | null
          margin_of_error?: string | null
          methodology?: string | null
          office_type?: string
          pollster?: string
          publish_date?: string
          sample_size?: number | null
          source_url?: string | null
          status?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "polls_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      login_attempts: {
        Row: {
          attempts: number
          ip_hash: string
          locked_until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          ip_hash: string
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          ip_hash?: string
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tracked_articles: {
        Row: {
          created_at: string
          news_id: string
          outcome: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          news_id: string
          outcome: string
          url: string
        }
        Update: {
          created_at?: string
          news_id?: string
          outcome?: string
          url?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      register_login_attempt: { Args: { p_ip_hash: string }; Returns: number }
      vote_audit: { Args: { p_poll: string }; Returns: Json }
      create_community_poll: {
        Args: {
          p_badge_label?: string
          p_ends_at?: string
          p_starts_at?: string
          p_description: string
          p_options: Json
          p_question: string
          p_slug: string
        }
        Returns: string
      }
      import_external_poll: {
        Args: {
          p_badge_label: string
          p_description: string
          p_ends_at: string
          p_options: Json
          p_question: string
          p_slug: string
          p_source: string
          p_total_votes: number
          p_url: string
        }
        Returns: string
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      save_poll: {
        Args: { p_id: string; p_poll: Json; p_results: Json }
        Returns: string
      }
      set_featured_poll: { Args: { p_id: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
