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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      areas: {
        Row: {
          added_amendments: boolean
          boundaries: Json | null
          created_at: string
          crop: string
          description: string
          farm_id: string
          fertilizer_other: string | null
          fertilizer_type: Database["public"]["Enums"]["fertilizer_kind"] | null
          fertilizer_yearly_amount_in_kg: number | null
          grew_cover_crops: boolean
          id: string
          irrigated: boolean
          months_under_practice: number
          name: string
          residue_management: Database["public"]["Enums"]["residue_management"]
          signature: string | null
          tillage_area: Database["public"]["Enums"]["coverage_level"] | null
          tillage_practice: Database["public"]["Enums"]["tillage_practice"]
          tillage_times: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_amendments: boolean
          boundaries?: Json | null
          created_at?: string
          crop: string
          description: string
          farm_id: string
          fertilizer_other?: string | null
          fertilizer_type?:
            | Database["public"]["Enums"]["fertilizer_kind"]
            | null
          fertilizer_yearly_amount_in_kg?: number | null
          grew_cover_crops: boolean
          id?: string
          irrigated: boolean
          months_under_practice: number
          name: string
          residue_management: Database["public"]["Enums"]["residue_management"]
          signature?: string | null
          tillage_area?: Database["public"]["Enums"]["coverage_level"] | null
          tillage_practice: Database["public"]["Enums"]["tillage_practice"]
          tillage_times: number
          updated_at?: string
        }
        Update: {
          added_amendments?: boolean
          boundaries?: Json | null
          created_at?: string
          crop?: string
          description?: string
          farm_id?: string
          fertilizer_other?: string | null
          fertilizer_type?:
            | Database["public"]["Enums"]["fertilizer_kind"]
            | null
          fertilizer_yearly_amount_in_kg?: number | null
          grew_cover_crops?: boolean
          id?: string
          irrigated?: boolean
          months_under_practice?: number
          name?: string
          residue_management?: Database["public"]["Enums"]["residue_management"]
          signature?: string | null
          tillage_area?: Database["public"]["Enums"]["coverage_level"] | null
          tillage_practice?: Database["public"]["Enums"]["tillage_practice"]
          tillage_times?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "areas_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      canonical_templates: {
        Row: {
          created_at: string
          id: string
          table_name: string
          template: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          table_name: string
          template: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          table_name?: string
          template?: NonNullable<Json>
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          burn_area: Database["public"]["Enums"]["coverage_level"] | null
          burn_at: string | null
          burn_material:
            | Database["public"]["Enums"]["burn_material_kind"]
            | null
          burn_material_other: string | null
          checked_at: string
          created_at: string
          fertilizer_amount_in_kg: number | null
          fertilizer_at: string | null
          fertilizer_other: string | null
          fertilizer_type: Database["public"]["Enums"]["fertilizer_kind"] | null
          id: string
          planted_at: string | null
          practice_id: string
          practice_type: Database["public"]["Enums"]["practice_type"]
          signature: string | null
          tillage_area: Database["public"]["Enums"]["coverage_level"] | null
          tillage_at: string | null
          tillage_practice: Database["public"]["Enums"]["tillage_practice"]
          tillage_times: number | null
        }
        ComputedFields: never
        Insert: {
          burn_area?: Database["public"]["Enums"]["coverage_level"] | null
          burn_at?: string | null
          burn_material?:
            | Database["public"]["Enums"]["burn_material_kind"]
            | null
          burn_material_other?: string | null
          checked_at: string
          created_at?: string
          fertilizer_amount_in_kg?: number | null
          fertilizer_at?: string | null
          fertilizer_other?: string | null
          fertilizer_type?:
            | Database["public"]["Enums"]["fertilizer_kind"]
            | null
          id?: string
          planted_at?: string | null
          practice_id: string
          practice_type: Database["public"]["Enums"]["practice_type"]
          signature?: string | null
          tillage_area?: Database["public"]["Enums"]["coverage_level"] | null
          tillage_at?: string | null
          tillage_practice: Database["public"]["Enums"]["tillage_practice"]
          tillage_times?: number | null
        }
        Update: {
          burn_area?: Database["public"]["Enums"]["coverage_level"] | null
          burn_at?: string | null
          burn_material?:
            | Database["public"]["Enums"]["burn_material_kind"]
            | null
          burn_material_other?: string | null
          checked_at?: string
          created_at?: string
          fertilizer_amount_in_kg?: number | null
          fertilizer_at?: string | null
          fertilizer_other?: string | null
          fertilizer_type?:
            | Database["public"]["Enums"]["fertilizer_kind"]
            | null
          id?: string
          planted_at?: string | null
          practice_id?: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          signature?: string | null
          tillage_area?: Database["public"]["Enums"]["coverage_level"] | null
          tillage_at?: string | null
          tillage_practice?: Database["public"]["Enums"]["tillage_practice"]
          tillage_times?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_practice_id_practice_type_fkey"
            columns: ["practice_id", "practice_type"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id", "type"]
          },
        ]
      }
      cover_crops_practices: {
        Row: {
          coverage: Database["public"]["Enums"]["coverage_level"]
          id: string
          practice_id: string
          practice_type: Database["public"]["Enums"]["practice_type"]
          sowing_pattern: Database["public"]["Enums"]["sowing_pattern"]
          species: Database["public"]["Enums"]["cover_crop_species"][]
          species_other: string | null
        }
        ComputedFields: never
        Insert: {
          coverage: Database["public"]["Enums"]["coverage_level"]
          id?: string
          practice_id: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          sowing_pattern: Database["public"]["Enums"]["sowing_pattern"]
          species: Database["public"]["Enums"]["cover_crop_species"][]
          species_other?: string | null
        }
        Update: {
          coverage?: Database["public"]["Enums"]["coverage_level"]
          id?: string
          practice_id?: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          sowing_pattern?: Database["public"]["Enums"]["sowing_pattern"]
          species?: Database["public"]["Enums"]["cover_crop_species"][]
          species_other?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cover_crops_practices_practice_id_practice_type_fkey"
            columns: ["practice_id", "practice_type"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id", "type"]
          },
        ]
      }
      farms: {
        Row: {
          address: string
          area: string | null
          boundaries: Json | null
          country: string
          created_at: string
          id: string
          name: string | null
          parcel_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          area?: string | null
          boundaries?: Json | null
          country: string
          created_at?: string
          id?: string
          name?: string | null
          parcel_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          area?: string | null
          boundaries?: Json | null
          country?: string
          created_at?: string
          id?: string
          name?: string | null
          parcel_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farms_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mulching_check_ins: {
        Row: {
          check_in_id: string
          id: string
          material: Database["public"]["Enums"]["mulch_material"] | null
          material_other: string | null
          material_state: Database["public"]["Enums"]["material_state"] | null
          mulch_added_at: string | null
          mulch_amount_in_kg: number | null
          mulch_remaining: Database["public"]["Enums"]["coverage_level"] | null
          practice_type: Database["public"]["Enums"]["practice_type"]
          source: Database["public"]["Enums"]["input_source"] | null
          source_description: string | null
        }
        ComputedFields: never
        Insert: {
          check_in_id: string
          id?: string
          material?: Database["public"]["Enums"]["mulch_material"] | null
          material_other?: string | null
          material_state?: Database["public"]["Enums"]["material_state"] | null
          mulch_added_at?: string | null
          mulch_amount_in_kg?: number | null
          mulch_remaining?: Database["public"]["Enums"]["coverage_level"] | null
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source?: Database["public"]["Enums"]["input_source"] | null
          source_description?: string | null
        }
        Update: {
          check_in_id?: string
          id?: string
          material?: Database["public"]["Enums"]["mulch_material"] | null
          material_other?: string | null
          material_state?: Database["public"]["Enums"]["material_state"] | null
          mulch_added_at?: string | null
          mulch_amount_in_kg?: number | null
          mulch_remaining?: Database["public"]["Enums"]["coverage_level"] | null
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source?: Database["public"]["Enums"]["input_source"] | null
          source_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mulching_check_ins_check_in_id_practice_type_fkey"
            columns: ["check_in_id", "practice_type"]
            isOneToOne: false
            referencedRelation: "check_ins"
            referencedColumns: ["id", "practice_type"]
          },
        ]
      }
      mulching_practices: {
        Row: {
          coverage: Database["public"]["Enums"]["coverage_level"]
          id: string
          material: Database["public"]["Enums"]["mulch_material"]
          material_other: string | null
          material_state: Database["public"]["Enums"]["material_state"]
          mulch_amount_in_kg: number
          practice_id: string
          practice_type: Database["public"]["Enums"]["practice_type"]
          source: Database["public"]["Enums"]["input_source"]
          source_description: string | null
        }
        ComputedFields: never
        Insert: {
          coverage: Database["public"]["Enums"]["coverage_level"]
          id?: string
          material: Database["public"]["Enums"]["mulch_material"]
          material_other?: string | null
          material_state: Database["public"]["Enums"]["material_state"]
          mulch_amount_in_kg: number
          practice_id: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source: Database["public"]["Enums"]["input_source"]
          source_description?: string | null
        }
        Update: {
          coverage?: Database["public"]["Enums"]["coverage_level"]
          id?: string
          material?: Database["public"]["Enums"]["mulch_material"]
          material_other?: string | null
          material_state?: Database["public"]["Enums"]["material_state"]
          mulch_amount_in_kg?: number
          practice_id?: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source?: Database["public"]["Enums"]["input_source"]
          source_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mulching_practices_practice_id_practice_type_fkey"
            columns: ["practice_id", "practice_type"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id", "type"]
          },
        ]
      }
      organic_amendments_check_ins: {
        Row: {
          amendment_added_at: string | null
          amendment_amount_in_kg: number | null
          amendment_other: string | null
          amendment_type: Database["public"]["Enums"]["amendment_kind"] | null
          check_in_id: string
          coverage: Database["public"]["Enums"]["coverage_level"] | null
          id: string
          manure_animal:
            | Database["public"]["Enums"]["manure_animal_kind"]
            | null
          manure_animal_other: string | null
          moisture: Database["public"]["Enums"]["moisture_level"] | null
          practice_type: Database["public"]["Enums"]["practice_type"]
          source: Database["public"]["Enums"]["input_source"] | null
          source_description: string | null
        }
        ComputedFields: never
        Insert: {
          amendment_added_at?: string | null
          amendment_amount_in_kg?: number | null
          amendment_other?: string | null
          amendment_type?: Database["public"]["Enums"]["amendment_kind"] | null
          check_in_id: string
          coverage?: Database["public"]["Enums"]["coverage_level"] | null
          id?: string
          manure_animal?:
            | Database["public"]["Enums"]["manure_animal_kind"]
            | null
          manure_animal_other?: string | null
          moisture?: Database["public"]["Enums"]["moisture_level"] | null
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source?: Database["public"]["Enums"]["input_source"] | null
          source_description?: string | null
        }
        Update: {
          amendment_added_at?: string | null
          amendment_amount_in_kg?: number | null
          amendment_other?: string | null
          amendment_type?: Database["public"]["Enums"]["amendment_kind"] | null
          check_in_id?: string
          coverage?: Database["public"]["Enums"]["coverage_level"] | null
          id?: string
          manure_animal?:
            | Database["public"]["Enums"]["manure_animal_kind"]
            | null
          manure_animal_other?: string | null
          moisture?: Database["public"]["Enums"]["moisture_level"] | null
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source?: Database["public"]["Enums"]["input_source"] | null
          source_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organic_amendments_check_ins_check_in_id_practice_type_fkey"
            columns: ["check_in_id", "practice_type"]
            isOneToOne: false
            referencedRelation: "check_ins"
            referencedColumns: ["id", "practice_type"]
          },
        ]
      }
      organic_amendments_practices: {
        Row: {
          amendment_amount_in_kg: number
          amendment_other: string | null
          amendment_type: Database["public"]["Enums"]["amendment_kind"]
          coverage: Database["public"]["Enums"]["coverage_level"]
          id: string
          manure_animal:
            | Database["public"]["Enums"]["manure_animal_kind"]
            | null
          manure_animal_other: string | null
          moisture: Database["public"]["Enums"]["moisture_level"]
          practice_id: string
          practice_type: Database["public"]["Enums"]["practice_type"]
          source: Database["public"]["Enums"]["input_source"]
          source_description: string | null
        }
        ComputedFields: never
        Insert: {
          amendment_amount_in_kg: number
          amendment_other?: string | null
          amendment_type: Database["public"]["Enums"]["amendment_kind"]
          coverage: Database["public"]["Enums"]["coverage_level"]
          id?: string
          manure_animal?:
            | Database["public"]["Enums"]["manure_animal_kind"]
            | null
          manure_animal_other?: string | null
          moisture: Database["public"]["Enums"]["moisture_level"]
          practice_id: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source: Database["public"]["Enums"]["input_source"]
          source_description?: string | null
        }
        Update: {
          amendment_amount_in_kg?: number
          amendment_other?: string | null
          amendment_type?: Database["public"]["Enums"]["amendment_kind"]
          coverage?: Database["public"]["Enums"]["coverage_level"]
          id?: string
          manure_animal?:
            | Database["public"]["Enums"]["manure_animal_kind"]
            | null
          manure_animal_other?: string | null
          moisture?: Database["public"]["Enums"]["moisture_level"]
          practice_id?: string
          practice_type?: Database["public"]["Enums"]["practice_type"]
          source?: Database["public"]["Enums"]["input_source"]
          source_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organic_amendments_practices_practice_id_practice_type_fkey"
            columns: ["practice_id", "practice_type"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id", "type"]
          },
        ]
      }
      practice_closures: {
        Row: {
          check_in_id: string
          created_at: string
          end_reason: Database["public"]["Enums"]["practice_end_reason"]
          harvest_amount_in_kg: number | null
          harvest_at: string | null
          id: string
          practice_id: string
        }
        ComputedFields: never
        Insert: {
          check_in_id: string
          created_at?: string
          end_reason: Database["public"]["Enums"]["practice_end_reason"]
          harvest_amount_in_kg?: number | null
          harvest_at?: string | null
          id?: string
          practice_id: string
        }
        Update: {
          check_in_id?: string
          created_at?: string
          end_reason?: Database["public"]["Enums"]["practice_end_reason"]
          harvest_amount_in_kg?: number | null
          harvest_at?: string | null
          id?: string
          practice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_closures_check_in_id_fkey"
            columns: ["check_in_id"]
            isOneToOne: true
            referencedRelation: "check_ins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_closures_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: true
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
      }
      practices: {
        Row: {
          area_id: string
          burn_area: Database["public"]["Enums"]["coverage_level"] | null
          burn_material:
            | Database["public"]["Enums"]["burn_material_kind"]
            | null
          burn_material_other: string | null
          created_at: string
          crop: string
          fertilizer_amount_in_kg: number | null
          fertilizer_other: string | null
          fertilizer_type: Database["public"]["Enums"]["fertilizer_kind"] | null
          finished_at: string | null
          id: string
          planted_at: string | null
          started_at: string
          tillage_area: Database["public"]["Enums"]["coverage_level"] | null
          tillage_practice: Database["public"]["Enums"]["tillage_practice"]
          tillage_times: number | null
          type: Database["public"]["Enums"]["practice_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id: string
          burn_area?: Database["public"]["Enums"]["coverage_level"] | null
          burn_material?:
            | Database["public"]["Enums"]["burn_material_kind"]
            | null
          burn_material_other?: string | null
          created_at?: string
          crop: string
          fertilizer_amount_in_kg?: number | null
          fertilizer_other?: string | null
          fertilizer_type?:
            | Database["public"]["Enums"]["fertilizer_kind"]
            | null
          finished_at?: string | null
          id?: string
          planted_at?: string | null
          started_at: string
          tillage_area?: Database["public"]["Enums"]["coverage_level"] | null
          tillage_practice: Database["public"]["Enums"]["tillage_practice"]
          tillage_times?: number | null
          type: Database["public"]["Enums"]["practice_type"]
          updated_at?: string
        }
        Update: {
          area_id?: string
          burn_area?: Database["public"]["Enums"]["coverage_level"] | null
          burn_material?:
            | Database["public"]["Enums"]["burn_material_kind"]
            | null
          burn_material_other?: string | null
          created_at?: string
          crop?: string
          fertilizer_amount_in_kg?: number | null
          fertilizer_other?: string | null
          fertilizer_type?:
            | Database["public"]["Enums"]["fertilizer_kind"]
            | null
          finished_at?: string | null
          id?: string
          planted_at?: string | null
          started_at?: string
          tillage_area?: Database["public"]["Enums"]["coverage_level"] | null
          tillage_practice?: Database["public"]["Enums"]["tillage_practice"]
          tillage_times?: number | null
          type?: Database["public"]["Enums"]["practice_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practices_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "areas"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string
          first_name: string | null
          id: string
          inquiry_id: string | null
          last_name: string | null
          national_id: string | null
          smart_account: string | null
          updated_at: string
          wallet: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          id?: string
          inquiry_id?: string | null
          last_name?: string | null
          national_id?: string | null
          smart_account?: string | null
          updated_at?: string
          wallet: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          id?: string
          inquiry_id?: string | null
          last_name?: string | null
          national_id?: string | null
          smart_account?: string | null
          updated_at?: string
          wallet?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_cover_crops_practice: {
        Args: { p_cover_crop: Json; p_practice: Json }
        Returns: string
      }
      create_mulching_check_in: {
        Args: { p_check_in: Json; p_mulching: Json }
        Returns: string
      }
      create_mulching_practice: {
        Args: { p_mulching: Json; p_practice: Json }
        Returns: string
      }
      create_organic_amendments_check_in: {
        Args: { p_amendment: Json; p_check_in: Json }
        Returns: string
      }
      create_organic_amendments_practice: {
        Args: { p_amendment: Json; p_practice: Json }
        Returns: string
      }
      create_practice_closure: {
        Args: { p_check_in: Json; p_closure: Json }
        Returns: string
      }
    }
    Enums: {
      amendment_kind: "compost" | "manure" | "other"
      burn_material_kind: "crop_residue" | "weeds_or_brush" | "other"
      cover_crop_species:
        | "common_beans"
        | "cowpea"
        | "pigeon_pea"
        | "lablab"
        | "velvet_bean"
        | "sunn_hemp"
        | "vetch"
        | "clover"
        | "other_legume"
        | "oats"
        | "rye"
        | "radish"
        | "millet"
        | "sorghum"
        | "mustard"
        | "buckwheat"
        | "other"
      coverage_level: "all" | "about_half" | "small_part"
      fertilizer_kind: "urea" | "npk" | "other"
      input_source: "this_farm" | "brought_in"
      manure_animal_kind:
        | "cattle"
        | "poultry"
        | "pigs"
        | "sheep_or_goats"
        | "other"
      material_state: "fresh_green" | "dry"
      moisture_level: "wet" | "dry"
      mulch_material:
        | "crop_residue"
        | "straw_or_hay"
        | "leaves_and_cuttings"
        | "other"
      practice_end_reason:
        | "season_finished"
        | "crop_failed"
        | "switching"
        | "cannot_continue"
      practice_type: "mulching" | "organic_amendments" | "cover_crops"
      residue_management: "burned" | "removed" | "left_on_soil" | "plowed_in"
      sowing_pattern: "alone" | "with_main_crop"
      tillage_practice: "conventional" | "reduced" | "no_till" | "native_fallow"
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
    Enums: {
      amendment_kind: ["compost", "manure", "other"],
      burn_material_kind: ["crop_residue", "weeds_or_brush", "other"],
      cover_crop_species: [
        "common_beans",
        "cowpea",
        "pigeon_pea",
        "lablab",
        "velvet_bean",
        "sunn_hemp",
        "vetch",
        "clover",
        "other_legume",
        "oats",
        "rye",
        "radish",
        "millet",
        "sorghum",
        "mustard",
        "buckwheat",
        "other",
      ],
      coverage_level: ["all", "about_half", "small_part"],
      fertilizer_kind: ["urea", "npk", "other"],
      input_source: ["this_farm", "brought_in"],
      manure_animal_kind: [
        "cattle",
        "poultry",
        "pigs",
        "sheep_or_goats",
        "other",
      ],
      material_state: ["fresh_green", "dry"],
      moisture_level: ["wet", "dry"],
      mulch_material: [
        "crop_residue",
        "straw_or_hay",
        "leaves_and_cuttings",
        "other",
      ],
      practice_end_reason: [
        "season_finished",
        "crop_failed",
        "switching",
        "cannot_continue",
      ],
      practice_type: ["mulching", "organic_amendments", "cover_crops"],
      residue_management: ["burned", "removed", "left_on_soil", "plowed_in"],
      sowing_pattern: ["alone", "with_main_crop"],
      tillage_practice: ["conventional", "reduced", "no_till", "native_fallow"],
    },
  },
} as const
