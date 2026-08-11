/**
 * Database types for the `public` schema.
 *
 * Hand-written to match supabase/migrations/*.sql exactly, in the same shape
 * the Supabase CLI emits, so you can replace this file wholesale later with:
 *
 *   npx supabase gen types typescript --project-id <id> --schema public \
 *     > src/types/database.ts
 *
 * The app deliberately never uses PostgREST embedded selects, so the
 * `Relationships` arrays stay empty and related rows are fetched separately
 * and joined in TypeScript (see src/lib/queries).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type ProfileRole = 'owner' | 'partner'
export type LocationSource = 'gps' | 'manual'
export type DatePrecision = 'day' | 'month'
export type FutureStatus = 'want' | 'done'
export type QuestionStatus = 'queued' | 'asked' | 'retired'

type Timestamps = {
  created_at: string
  updated_at: string
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          role: ProfileRole
          display_name: string
          nickname: string | null
          timezone: string
          hue: number
        } & Timestamps
        Insert: {
          id: string
          role: ProfileRole
          display_name: string
          nickname?: string | null
          timezone?: string
          hue?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          display_name?: string
          nickname?: string | null
          timezone?: string
          hue?: number
        }
        Relationships: []
      }

      space_settings: {
        Row: { id: boolean; relationship_start: string | null; updated_at: string }
        Insert: { id?: boolean; relationship_start?: string | null; updated_at?: string }
        Update: { relationship_start?: string | null }
        Relationships: []
      }

      /**
       * Wall-clock times in the owner's timezone, with no date attached.
       * Postgres `time` columns arrive as 'HH:MM:SS' over PostgREST.
       */
      profile_schedules: {
        Row: {
          profile_id: string
          sleep_start: string
          sleep_end: string
          has_work: boolean
          work_start: string | null
          work_end: string | null
          updated_at: string
        }
        Insert: {
          profile_id: string
          sleep_start: string
          sleep_end: string
          has_work?: boolean
          work_start?: string | null
          work_end?: string | null
          updated_at?: string
        }
        Update: {
          sleep_start?: string
          sleep_end?: string
          has_work?: boolean
          work_start?: string | null
          work_end?: string | null
          updated_at?: string
        }
        Relationships: []
      }

      profile_locations: {
        Row: {
          profile_id: string
          latitude: number
          longitude: number
          label: string | null
          accuracy_m: number | null
          source: LocationSource
          updated_at: string
        }
        Insert: {
          profile_id: string
          latitude: number
          longitude: number
          label?: string | null
          accuracy_m?: number | null
          source?: LocationSource
          updated_at?: string
        }
        Update: {
          latitude?: number
          longitude?: number
          label?: string | null
          accuracy_m?: number | null
          source?: LocationSource
          updated_at?: string
        }
        Relationships: []
      }

      meetings: {
        Row: {
          id: string
          starts_at: string
          ends_at: string | null
          title: string | null
          place: string | null
          created_by: string
        } & Timestamps
        Insert: {
          id?: string
          starts_at: string
          ends_at?: string | null
          title?: string | null
          place?: string | null
          created_by: string
        }
        Update: {
          starts_at?: string
          ends_at?: string | null
          title?: string | null
          place?: string | null
        }
        Relationships: []
      }

      future_items: {
        Row: {
          id: string
          created_by: string
          title: string
          description: string | null
          status: FutureStatus
          target_date: string | null
          completed_at: string | null
          completed_by: string | null
        } & Timestamps
        Insert: {
          id?: string
          created_by: string
          title: string
          description?: string | null
          status?: FutureStatus
          target_date?: string | null
        }
        Update: {
          title?: string
          description?: string | null
          status?: FutureStatus
          target_date?: string | null
          completed_at?: string | null
          completed_by?: string | null
        }
        Relationships: []
      }

      messages: {
        Row: {
          id: string
          author_id: string
          title: string | null
          body: string
          image_path: string | null
          written_at: string
        } & Timestamps
        Insert: {
          id?: string
          author_id: string
          title?: string | null
          body: string
          image_path?: string | null
          written_at?: string
        }
        Update: {
          title?: string | null
          body?: string
          image_path?: string | null
          written_at?: string
        }
        Relationships: []
      }

      memories: {
        Row: {
          id: string
          author_id: string
          title: string
          body: string
          happened_on: string
          date_precision: DatePrecision
          /** generated column: to_char(happened_on, 'YYYY-MM') */
          month_key: string
          future_item_id: string | null
        } & Timestamps
        Insert: {
          id?: string
          author_id: string
          title: string
          body: string
          happened_on: string
          date_precision?: DatePrecision
          future_item_id?: string | null
        }
        Update: {
          title?: string
          body?: string
          happened_on?: string
          date_precision?: DatePrecision
          future_item_id?: string | null
        }
        Relationships: []
      }

      memory_images: {
        Row: {
          id: string
          memory_id: string
          storage_path: string
          width: number | null
          height: number | null
          alt: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          memory_id: string
          storage_path: string
          width?: number | null
          height?: number | null
          alt?: string | null
          sort_order?: number
        }
        Update: { alt?: string | null; sort_order?: number }
        Relationships: []
      }

      daily_notes: {
        Row: { id: string; author_id: string; body: string; created_at: string }
        Insert: { id?: string; author_id: string; body: string; created_at?: string }
        Update: { body?: string }
        Relationships: []
      }

      questions: {
        Row: {
          id: string
          prompt: string
          created_by: string | null
          status: QuestionStatus
          asked_on: string | null
          created_at: string
        }
        Insert: {
          id?: string
          prompt: string
          created_by: string
          status?: QuestionStatus
          asked_on?: string | null
        }
        Update: { prompt?: string; status?: QuestionStatus }
        Relationships: []
      }

      question_answers: {
        Row: {
          id: string
          question_id: string
          author_id: string
          body: string
        } & Timestamps
        Insert: { id?: string; question_id: string; author_id: string; body: string }
        Update: { body?: string }
        Relationships: []
      }

      statuses: {
        Row: { profile_id: string; body: string; song: string | null; updated_at: string }
        Insert: { profile_id: string; body: string; song?: string | null; updated_at?: string }
        Update: { body?: string; song?: string | null; updated_at?: string }
        Relationships: []
      }

      voice_notes: {
        Row: {
          id: string
          author_id: string
          storage_path: string
          duration_ms: number
          mime_type: string
          size_bytes: number
          created_at: string
        }
        Insert: {
          id?: string
          author_id: string
          storage_path: string
          duration_ms: number
          mime_type: string
          size_bytes: number
        }
        Update: never
        Relationships: []
      }
    }

    Views: {
      memory_months: {
        Row: {
          month_key: string | null
          memory_count: number | null
          first_on: string | null
          last_on: string | null
        }
        Relationships: []
      }
    }

    Functions: {
      is_member: { Args: Record<string, never>; Returns: boolean }
      my_role: { Args: Record<string, never>; Returns: string }
      random_message: {
        Args: { exclude_ids?: string[] }
        Returns: Database['public']['Tables']['messages']['Row'][]
      }
      todays_question: {
        Args: { p_day: string }
        Returns: Database['public']['Tables']['questions']['Row'] | null
      }
      space_counts: {
        Args: Record<string, never>
        Returns: {
          message_count: number
          memory_count: number
          note_count: number
          voice_note_count: number
        }[]
      }
    }

    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

/* --- convenience aliases -------------------------------------------------- */

type PublicSchema = Database['public']

export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row']
export type Insertable<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert']
export type Updatable<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update']

export type Profile = Tables<'profiles'>
export type SpaceSettings = Tables<'space_settings'>
export type ProfileLocation = Tables<'profile_locations'>
export type ProfileSchedule = Tables<'profile_schedules'>
export type Meeting = Tables<'meetings'>
export type FutureItem = Tables<'future_items'>
export type Message = Tables<'messages'>
export type Memory = Tables<'memories'>
export type MemoryImage = Tables<'memory_images'>
export type DailyNote = Tables<'daily_notes'>
export type Question = Tables<'questions'>
export type QuestionAnswer = Tables<'question_answers'>
export type Status = Tables<'statuses'>
export type VoiceNote = Tables<'voice_notes'>
export type MemoryMonth = PublicSchema['Views']['memory_months']['Row']
