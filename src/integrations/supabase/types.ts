export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      achievers: {
        Row: {
          created_at: string
          exam_name: string
          id: string
          image_path: string
          rank_or_score: string | null
          student_name: string
          year: number | null
        }
        Insert: {
          created_at?: string
          exam_name: string
          id?: string
          image_path: string
          rank_or_score?: string | null
          student_name: string
          year?: number | null
        }
        Update: {
          created_at?: string
          exam_name?: string
          id?: string
          image_path?: string
          rank_or_score?: string | null
          student_name?: string
          year?: number | null
        }
        Relationships: []
      }
      admission_inquiries: {
        Row: {
          city: string | null
          contact_number: string
          created_at: string
          current_class: string
          id: string
          notes: string | null
          parent_name: string
          residency_type: string | null
          status: string
          student_name: string
          target_exam: string | null
        }
        Insert: {
          city?: string | null
          contact_number: string
          created_at?: string
          current_class: string
          id?: string
          notes?: string | null
          parent_name: string
          residency_type?: string | null
          status?: string
          student_name: string
          target_exam?: string | null
        }
        Update: {
          city?: string | null
          contact_number?: string
          created_at?: string
          current_class?: string
          id?: string
          notes?: string | null
          parent_name?: string
          residency_type?: string | null
          status?: string
          student_name?: string
          target_exam?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_pinned: boolean
          message: string
          target_class: string
          title: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_pinned?: boolean
          message: string
          target_class?: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_pinned?: boolean
          message?: string
          target_class?: string
          title?: string
        }
        Relationships: []
      }
      application_documents: {
        Row: {
          application_id: string
          created_at: string
          document_type: string
          file_name: string
          file_path: string
          id: string
        }
        Insert: {
          application_id: string
          created_at?: string
          document_type: string
          file_name: string
          file_path: string
          id?: string
        }
        Update: {
          application_id?: string
          created_at?: string
          document_type?: string
          file_name?: string
          file_path?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_documents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          aadhaar_number: string
          admission_number: string
          admission_type: string
          amount_paid: number
          category: string
          city: string
          class: string
          contact_number: string
          created_at: string
          current_school: string
          date_of_birth: string
          declaration_date: string
          email: string
          exams_preparing_for: string[]
          father_name: string
          father_occupation: string
          full_name: string
          gender: string
          id: string
          landmark: string | null
          last_year_percentage: number
          mother_name: string
          mother_occupation: string
          payment_mode: string
          pin_code: string
          place: string
          residency_type: string | null
          sats_number: string
          second_contact_number: string | null
          state: string
          street_address: string
          subjects_weak_in: string | null
          transaction_id: string
        }
        Insert: {
          aadhaar_number: string
          admission_number: string
          admission_type: string
          amount_paid: number
          category: string
          city: string
          class: string
          contact_number: string
          created_at?: string
          current_school: string
          date_of_birth: string
          declaration_date: string
          email: string
          exams_preparing_for: string[]
          father_name: string
          father_occupation: string
          full_name: string
          gender: string
          id?: string
          landmark?: string | null
          last_year_percentage: number
          mother_name: string
          mother_occupation: string
          payment_mode: string
          pin_code: string
          place: string
          residency_type?: string | null
          sats_number: string
          second_contact_number?: string | null
          state: string
          street_address: string
          subjects_weak_in?: string | null
          transaction_id: string
        }
        Update: {
          aadhaar_number?: string
          admission_number?: string
          admission_type?: string
          amount_paid?: number
          category?: string
          city?: string
          class?: string
          contact_number?: string
          created_at?: string
          current_school?: string
          date_of_birth?: string
          declaration_date?: string
          email?: string
          exams_preparing_for?: string[]
          father_name?: string
          father_occupation?: string
          full_name?: string
          gender?: string
          id?: string
          landmark?: string | null
          last_year_percentage?: number
          mother_name?: string
          mother_occupation?: string
          payment_mode?: string
          pin_code?: string
          place?: string
          residency_type?: string | null
          sats_number?: string
          second_contact_number?: string | null
          state?: string
          street_address?: string
          subjects_weak_in?: string | null
          transaction_id?: string
        }
        Relationships: []
      }
      authorized_users: {
        Row: {
          created_at: string
          email: string
          id: string
          is_active: boolean | null
          mobile_number: string | null
          name: string | null
          role: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_active?: boolean | null
          mobile_number?: string | null
          name?: string | null
          role: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean | null
          mobile_number?: string | null
          name?: string | null
          role?: string
        }
        Relationships: []
      }
      exam_content: {
        Row: {
          assigned_by: string | null
          content_type: string
          created_at: string
          data: Json
          exam_type: string
          id: string
          is_from_pyp: boolean
          language: string
          subject: string | null
          target_class: string | null
          target_student_id: string | null
          topic: string | null
          updated_at: string
          year: number | null
        }
        Insert: {
          assigned_by?: string | null
          content_type: string
          created_at?: string
          data: Json
          exam_type: string
          id?: string
          is_from_pyp?: boolean
          language?: string
          subject?: string | null
          target_class?: string | null
          target_student_id?: string | null
          topic?: string | null
          updated_at?: string
          year?: number | null
        }
        Update: {
          assigned_by?: string | null
          content_type?: string
          created_at?: string
          data?: Json
          exam_type?: string
          id?: string
          is_from_pyp?: boolean
          language?: string
          subject?: string | null
          target_class?: string | null
          target_student_id?: string | null
          topic?: string | null
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      device_push_tokens: {
        Row: {
          id: string
          platform: string
          role: string
          student_class: string | null
          student_id: string | null
          token: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          id?: string
          platform?: string
          role?: string
          student_class?: string | null
          student_id?: string | null
          token: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          id?: string
          platform?: string
          role?: string
          student_class?: string | null
          student_id?: string | null
          token?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      fee_installments: {
        Row: {
          amount_due: number
          application_id: string
          created_at: string
          due_date: string
          id: string
          installment_number: number
          last_reminded_at: string | null
          paid_amount: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount_due: number
          application_id: string
          created_at?: string
          due_date: string
          id?: string
          installment_number?: number
          last_reminded_at?: string | null
          paid_amount?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount_due?: number
          application_id?: string
          created_at?: string
          due_date?: string
          id?: string
          installment_number?: number
          last_reminded_at?: string | null
          paid_amount?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_installments_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          payment_amount: number
          payment_date: string
          payment_method: string
          receipt_number: string | null
          student_fees_id: string
          submitted_utr: string | null
          transaction_id: string | null
          verification_notes: string | null
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          payment_amount: number
          payment_date?: string
          payment_method: string
          receipt_number?: string | null
          student_fees_id: string
          submitted_utr?: string | null
          transaction_id?: string | null
          verification_notes?: string | null
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          payment_amount?: number
          payment_date?: string
          payment_method?: string
          receipt_number?: string | null
          student_fees_id?: string
          submitted_utr?: string | null
          transaction_id?: string | null
          verification_notes?: string | null
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_student_fees_id_fkey"
            columns: ["student_fees_id"]
            isOneToOne: false
            referencedRelation: "student_fees"
            referencedColumns: ["id"]
          },
        ]
      }
      homework: {
        Row: {
          assigned_by: string
          assigned_to_class: string
          assigned_to_students: string[] | null
          created_at: string
          description: string | null
          google_drive_link: string
          id: string
          subject: string
          title: string
          updated_at: string | null
        }
        Insert: {
          assigned_by: string
          assigned_to_class: string
          assigned_to_students?: string[] | null
          created_at?: string
          description?: string | null
          google_drive_link: string
          id?: string
          subject: string
          title: string
          updated_at?: string | null
        }
        Update: {
          assigned_by?: string
          assigned_to_class?: string
          assigned_to_students?: string[] | null
          created_at?: string
          description?: string | null
          google_drive_link?: string
          id?: string
          subject?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      institution_settings: {
        Row: {
          address: string | null
          created_at: string | null
          id: string
          merchant_name: string
          phone: string | null
          updated_at: string | null
          upi_id: string
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          id?: string
          merchant_name: string
          phone?: string | null
          updated_at?: string | null
          upi_id: string
        }
        Update: {
          address?: string | null
          created_at?: string | null
          id?: string
          merchant_name?: string
          phone?: string | null
          updated_at?: string | null
          upi_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          filter_type: string
          filter_value: string | null
          id: string
          message: string
          sender_id: string | null
        }
        Insert: {
          created_at?: string
          filter_type: string
          filter_value?: string | null
          id?: string
          message: string
          sender_id?: string | null
        }
        Update: {
          created_at?: string
          filter_type?: string
          filter_value?: string | null
          id?: string
          message?: string
          sender_id?: string | null
        }
        Relationships: []
      }
      omr_tests: {
        Row: {
          answer_key: Json
          created_at: string
          created_by: string | null
          id: string
          marks_per_question: number
          negative_marks: number
          subject: string
          test_name: string
          total_questions: number
        }
        Insert: {
          answer_key: Json
          created_at?: string
          created_by?: string | null
          id?: string
          marks_per_question?: number
          negative_marks?: number
          subject: string
          test_name: string
          total_questions: number
        }
        Update: {
          answer_key?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          marks_per_question?: number
          negative_marks?: number
          subject?: string
          test_name?: string
          total_questions?: number
        }
        Relationships: []
      }
      student_fees: {
        Row: {
          application_id: string
          created_at: string
          fee_breakdown: Json | null
          fee_category: string | null
          id: string
          paid_amount: number
          paid_date: string | null
          payment_status: string
          pending_amount: number
          total_fees: number
          updated_at: string | null
        }
        Insert: {
          application_id: string
          created_at?: string
          fee_breakdown?: Json | null
          fee_category?: string | null
          id?: string
          paid_amount?: number
          paid_date?: string | null
          payment_status?: string
          pending_amount?: number
          total_fees: number
          updated_at?: string | null
        }
        Update: {
          application_id?: string
          created_at?: string
          fee_breakdown?: Json | null
          fee_category?: string | null
          id?: string
          paid_amount?: number
          paid_date?: string | null
          payment_status?: string
          pending_amount?: number
          total_fees?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_fees_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      student_marks: {
        Row: {
          created_at: string
          id: string
          marks_obtained: number
          student_id: string
          subject: string
          test_date: string
          test_name: string
          total_marks: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          marks_obtained: number
          student_id: string
          subject: string
          test_date: string
          test_name: string
          total_marks: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          marks_obtained?: number
          student_id?: string
          subject?: string
          test_date?: string
          test_name?: string
          total_marks?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_marks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      student_quiz_results: {
        Row: {
          attempt_number: number
          content_id: string | null
          created_at: string
          exam_type: string
          id: string
          language: string
          quiz_data: Json
          score: number
          student_id: string | null
          total_questions: number
        }
        Insert: {
          attempt_number?: number
          content_id?: string | null
          created_at?: string
          exam_type: string
          id?: string
          language?: string
          quiz_data: Json
          score: number
          student_id?: string | null
          total_questions: number
        }
        Update: {
          attempt_number?: number
          content_id?: string | null
          created_at?: string
          exam_type?: string
          id?: string
          language?: string
          quiz_data?: Json
          score?: number
          student_id?: string | null
          total_questions?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      get_staff_role: {
        Args: Record<string, never>
        Returns: string | null
      }
      get_student_leaderboard: {
        Args: Record<string, never>
        Returns: {
          class: string
          full_name: string
          id: string
          total_score: number
        }[]
      }
      is_admin_user: {
        Args: Record<string, never>
        Returns: boolean
      }
      staff_email_by_mobile: {
        Args: {
          input_mobile: string
        }
        Returns: string | null
      }
      register_device_push_token: {
        Args: {
          p_token: string
          p_platform?: string
          p_role?: string
          p_student_id?: string | null
          p_student_class?: string | null
        }
        Returns: undefined
      }
      student_login_lookup: {
        Args: {
          input_mobile: string
          input_dob: string
        }
        Returns: {
          admission_number: string
          class: string
          contact_number: string
          email: string
          father_name: string
          full_name: string
          id: string
          second_contact_number: string | null
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database['public']

export type Tables<
  PublicTableNameOrOptions extends
  | keyof (PublicSchema['Tables'] & PublicSchema['Views'])
  | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
  ? keyof (Database[PublicTableNameOrOptions['schema']]['Tables'] &
    Database[PublicTableNameOrOptions['schema']]['Views'])
  : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions['schema']]['Tables'] &
    Database[PublicTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
  ? R
  : never
  : PublicTableNameOrOptions extends keyof (PublicSchema['Tables'] &
    PublicSchema['Views'])
  ? (PublicSchema['Tables'] &
    PublicSchema['Views'])[PublicTableNameOrOptions] extends {
      Row: infer R
    }
  ? R
  : never
  : never

export type TablesInsert<
  PublicTableNameOrOptions extends
  | keyof PublicSchema['Tables']
  | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
  ? keyof Database[PublicTableNameOrOptions['schema']]['Tables']
  : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions['schema']]['Tables'][TableName] extends {
    Insert: infer I
  }
  ? I
  : never
  : PublicTableNameOrOptions extends keyof PublicSchema['Tables']
  ? PublicSchema['Tables'][PublicTableNameOrOptions] extends {
    Insert: infer I
  }
  ? I
  : never
  : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
  | keyof PublicSchema['Tables']
  | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
  ? keyof Database[PublicTableNameOrOptions['schema']]['Tables']
  : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions['schema']]['Tables'][TableName] extends {
    Update: infer U
  }
  ? U
  : never
  : PublicTableNameOrOptions extends keyof PublicSchema['Tables']
  ? PublicSchema['Tables'][PublicTableNameOrOptions] extends {
    Update: infer U
  }
  ? U
  : never
  : never

export type Enums<
  PublicEnumNameOrOptions extends
  | keyof PublicSchema['Enums']
  | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
  ? keyof Database[PublicEnumNameOrOptions['schema']]['Enums']
  : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions['schema']]['Enums'][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema['Enums']
  ? PublicSchema['Enums'][PublicEnumNameOrOptions]
  : never
