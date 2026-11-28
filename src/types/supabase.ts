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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      archived_records: {
        Row: {
          archived_by: string
          created_at: string
          entity_code: string
          entity_type: string
          id: string
          summary: string
        }
        Insert: {
          archived_by: string
          created_at?: string
          entity_code: string
          entity_type: string
          id?: string
          summary: string
        }
        Update: {
          archived_by?: string
          created_at?: string
          entity_code?: string
          entity_type?: string
          id?: string
          summary?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_name: string
          actor_role: string
          category: string
          created_at: string
          details: string | null
          id: string
        }
        Insert: {
          action: string
          actor_name: string
          actor_role: string
          category: string
          created_at?: string
          details?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_name?: string
          actor_role?: string
          category?: string
          created_at?: string
          details?: string | null
          id?: string
        }
        Relationships: []
      }
      booking_change_requests: {
        Row: {
          booking_id: string
          booking_room_id: string | null
          created_at: string
          customer_id: string | null
          desired_check_in: string | null
          desired_check_out: string | null
          id: string
          reason: string
          request_type: string
          reviewed_at: string | null
          reviewed_by: string | null
          staff_reply: string | null
          status: string
        }
        Insert: {
          booking_id: string
          booking_room_id?: string | null
          created_at?: string
          customer_id?: string | null
          desired_check_in?: string | null
          desired_check_out?: string | null
          id?: string
          reason: string
          request_type: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          staff_reply?: string | null
          status?: string
        }
        Update: {
          booking_id?: string
          booking_room_id?: string | null
          created_at?: string
          customer_id?: string | null
          desired_check_in?: string | null
          desired_check_out?: string | null
          id?: string
          reason?: string
          request_type?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          staff_reply?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_change_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_change_requests_booking_room_id_fkey"
            columns: ["booking_room_id"]
            isOneToOne: false
            referencedRelation: "booking_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_change_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_change_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_rooms: {
        Row: {
          agreed_rate: number | null
          allocated_advance: number
          booking_id: string
          cancellation_reason: string | null
          check_in_date: string
          check_out_date: string
          consumed_amount: number
          created_at: string
          customer_account_id: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          nightly_rate: number
          room_id: string
          settled_at: string | null
          status: string
        }
        Insert: {
          agreed_rate?: number | null
          allocated_advance?: number
          booking_id: string
          cancellation_reason?: string | null
          check_in_date: string
          check_out_date: string
          consumed_amount?: number
          created_at?: string
          customer_account_id?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          nightly_rate?: number
          room_id: string
          settled_at?: string | null
          status?: string
        }
        Update: {
          agreed_rate?: number | null
          allocated_advance?: number
          booking_id?: string
          cancellation_reason?: string | null
          check_in_date?: string
          check_out_date?: string
          consumed_amount?: number
          created_at?: string
          customer_account_id?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          nightly_rate?: number
          room_id?: string
          settled_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_rooms_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_rooms_customer_account_id_fkey"
            columns: ["customer_account_id"]
            isOneToOne: false
            referencedRelation: "customer_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          agreed_price: number | null
          agreed_price_by: string | null
          agreed_price_reason: string | null
          board_type: string
          booking_code: string
          cancellation_reason: string | null
          check_in_date: string
          check_out_date: string
          created_at: string
          created_by: string | null
          early_late_fee: number
          early_late_reason: string | null
          guest_id: string
          hold_expires_at: string | null
          id: string
          is_no_show: boolean
          notes: string | null
          owner_customer_id: string | null
          paid_amount: number
          room_id: string
          source: string
          status: string
          total_amount: number
        }
        Insert: {
          agreed_price?: number | null
          agreed_price_by?: string | null
          agreed_price_reason?: string | null
          board_type?: string
          booking_code: string
          cancellation_reason?: string | null
          check_in_date: string
          check_out_date: string
          created_at?: string
          created_by?: string | null
          early_late_fee?: number
          early_late_reason?: string | null
          guest_id: string
          hold_expires_at?: string | null
          id?: string
          is_no_show?: boolean
          notes?: string | null
          owner_customer_id?: string | null
          paid_amount?: number
          room_id: string
          source?: string
          status?: string
          total_amount?: number
        }
        Update: {
          agreed_price?: number | null
          agreed_price_by?: string | null
          agreed_price_reason?: string | null
          board_type?: string
          booking_code?: string
          cancellation_reason?: string | null
          check_in_date?: string
          check_out_date?: string
          created_at?: string
          created_by?: string | null
          early_late_fee?: number
          early_late_reason?: string | null
          guest_id?: string
          hold_expires_at?: string | null
          id?: string
          is_no_show?: boolean
          notes?: string | null
          owner_customer_id?: string | null
          paid_amount?: number
          room_id?: string
          source?: string
          status?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "bookings_agreed_price_by_fkey"
            columns: ["agreed_price_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_owner_customer_id_fkey"
            columns: ["owner_customer_id"]
            isOneToOne: false
            referencedRelation: "customer_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaning_inspections: {
        Row: {
          booking_id: string | null
          coffee_set_ok: boolean
          created_at: string
          damage_amount: number
          damage_catalog_id: string | null
          id: string
          inspector_id: string | null
          minibar_note: string | null
          photo_url: string | null
          robes_ok: boolean
          room_id: string
          status: string
          towels_ok: boolean
        }
        Insert: {
          booking_id?: string | null
          coffee_set_ok?: boolean
          created_at?: string
          damage_amount?: number
          damage_catalog_id?: string | null
          id?: string
          inspector_id?: string | null
          minibar_note?: string | null
          photo_url?: string | null
          robes_ok?: boolean
          room_id: string
          status?: string
          towels_ok?: boolean
        }
        Update: {
          booking_id?: string | null
          coffee_set_ok?: boolean
          created_at?: string
          damage_amount?: number
          damage_catalog_id?: string | null
          id?: string
          inspector_id?: string | null
          minibar_note?: string | null
          photo_url?: string | null
          robes_ok?: boolean
          room_id?: string
          status?: string
          towels_ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "cleaning_inspections_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_inspections_damage_catalog_id_fkey"
            columns: ["damage_catalog_id"]
            isOneToOne: false
            referencedRelation: "damage_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_inspections_inspector_id_fkey"
            columns: ["inspector_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_inspections_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_accounts: {
        Row: {
          created_at: string
          email: string | null
          email_verified: boolean
          full_name: string
          guest_id: string | null
          id: string
          is_blocked: boolean
          must_change_password: boolean
          password_hash: string
          phone: string
          session_version: number
        }
        Insert: {
          created_at?: string
          email?: string | null
          email_verified?: boolean
          full_name: string
          guest_id?: string | null
          id?: string
          is_blocked?: boolean
          must_change_password?: boolean
          password_hash: string
          phone: string
          session_version?: number
        }
        Update: {
          created_at?: string
          email?: string | null
          email_verified?: boolean
          full_name?: string
          guest_id?: string | null
          id?: string
          is_blocked?: boolean
          must_change_password?: boolean
          password_hash?: string
          phone?: string
          session_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_accounts_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_sessions: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          is_revoked: boolean
          revoked_at: string | null
          token_hash: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          is_revoked?: boolean
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          is_revoked?: boolean
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_sessions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      damage_catalog: {
        Row: {
          created_at: string
          fixed_price: number
          id: string
          is_active: boolean
          item_name: string
        }
        Insert: {
          created_at?: string
          fixed_price: number
          id?: string
          is_active?: boolean
          item_name: string
        }
        Update: {
          created_at?: string
          fixed_price?: number
          id?: string
          is_active?: boolean
          item_name?: string
        }
        Relationships: []
      }
      debt_permissions: {
        Row: {
          agreed_repayment_date: string | null
          approved_by: string | null
          booking_id: string
          booking_room_id: string | null
          created_at: string
          debt_amount: number
          decision_note: string | null
          id: string
          reason: string
          requested_by: string | null
          reviewed_at: string | null
          status: string
        }
        Insert: {
          agreed_repayment_date?: string | null
          approved_by?: string | null
          booking_id: string
          booking_room_id?: string | null
          created_at?: string
          debt_amount: number
          decision_note?: string | null
          id?: string
          reason: string
          requested_by?: string | null
          reviewed_at?: string | null
          status?: string
        }
        Update: {
          agreed_repayment_date?: string | null
          approved_by?: string | null
          booking_id?: string
          booking_room_id?: string | null
          created_at?: string
          debt_amount?: number
          decision_note?: string | null
          id?: string
          reason?: string
          requested_by?: string | null
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "debt_permissions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_permissions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_permissions_booking_room_id_fkey"
            columns: ["booking_room_id"]
            isOneToOne: false
            referencedRelation: "booking_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_permissions_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_vip: boolean
          notes: string | null
          passport_serial: string | null
          phone: string
        }
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          is_vip?: boolean
          notes?: string | null
          passport_serial?: string | null
          phone: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_vip?: boolean
          notes?: string | null
          passport_serial?: string | null
          phone?: string
        }
        Relationships: []
      }
      hotel_settings: {
        Row: {
          id: string
          setting_key: string
          setting_value: Json
          updated_at: string
        }
        Insert: {
          id?: string
          setting_key: string
          setting_value?: Json
          updated_at?: string
        }
        Update: {
          id?: string
          setting_key?: string
          setting_value?: Json
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          category: string
          created_at: string
          id: string
          is_read: boolean
          is_resolved: boolean
          message: string
          priority: string
          resolved_at: string | null
          resolved_by: string | null
          target_role: string
          title: string
        }
        Insert: {
          action_url?: string | null
          category?: string
          created_at?: string
          id?: string
          is_read?: boolean
          is_resolved?: boolean
          message: string
          priority?: string
          resolved_at?: string | null
          resolved_by?: string | null
          target_role?: string
          title: string
        }
        Update: {
          action_url?: string | null
          category?: string
          created_at?: string
          id?: string
          is_read?: boolean
          is_resolved?: boolean
          message?: string
          priority?: string
          resolved_at?: string | null
          resolved_by?: string | null
          target_role?: string
          title?: string
        }
        Relationships: []
      }
      password_reset_requests: {
        Row: {
          created_at: string
          customer_id: string | null
          handled_by: string | null
          id: string
          note: string | null
          phone: string
          status: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          phone: string
          status?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          phone?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_reset_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "password_reset_requests_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          booking_id: string
          booking_room_id: string
          created_at: string
          created_by: string | null
          id: string
          payment_id: string
        }
        Insert: {
          amount: number
          booking_id: string
          booking_room_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          payment_id: string
        }
        Update: {
          amount?: number
          booking_id?: string
          booking_room_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_booking_room_id_fkey"
            columns: ["booking_room_id"]
            isOneToOne: false
            referencedRelation: "booking_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          booking_id: string | null
          card_part: number
          cash_part: number
          created_at: string
          created_by: string | null
          description: string
          direction: string
          id: string
          payment_method: string
          receipt_code: string
          status: string
          tx_code: string
        }
        Insert: {
          amount: number
          booking_id?: string | null
          card_part?: number
          cash_part?: number
          created_at?: string
          created_by?: string | null
          description: string
          direction: string
          id?: string
          payment_method: string
          receipt_code: string
          status?: string
          tx_code: string
        }
        Update: {
          amount?: number
          booking_id?: string | null
          card_part?: number
          cash_part?: number
          created_at?: string
          created_by?: string | null
          description?: string
          direction?: string
          id?: string
          payment_method?: string
          receipt_code?: string
          status?: string
          tx_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_adjustments: {
        Row: {
          adjustment_type: string
          amount: number
          approved_by: string | null
          created_at: string
          id: string
          notify_staff: boolean
          period_month: string
          reason: string
          staff_id: string
        }
        Insert: {
          adjustment_type: string
          amount: number
          approved_by?: string | null
          created_at?: string
          id?: string
          notify_staff?: boolean
          period_month?: string
          reason: string
          staff_id: string
        }
        Update: {
          adjustment_type?: string
          amount?: number
          approved_by?: string | null
          created_at?: string
          id?: string
          notify_staff?: boolean
          period_month?: string
          reason?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_adjustments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_adjustments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      refund_requests: {
        Row: {
          approved_amount: number | null
          booking_id: string
          booking_room_id: string | null
          created_at: string
          id: string
          payment_id: string | null
          payout_at: string | null
          payout_by: string | null
          payout_method: string | null
          reason: string
          requested_amount: number
          requested_by: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          approved_amount?: number | null
          booking_id: string
          booking_room_id?: string | null
          created_at?: string
          id?: string
          payment_id?: string | null
          payout_at?: string | null
          payout_by?: string | null
          payout_method?: string | null
          reason: string
          requested_amount: number
          requested_by?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          approved_amount?: number | null
          booking_id?: string
          booking_room_id?: string | null
          created_at?: string
          id?: string
          payment_id?: string | null
          payout_at?: string | null
          payout_by?: string | null
          payout_method?: string | null
          reason?: string
          requested_amount?: number
          requested_by?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_booking_room_id_fkey"
            columns: ["booking_room_id"]
            isOneToOne: false
            referencedRelation: "booking_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_payout_by_fkey"
            columns: ["payout_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          assigned_housekeeper_id: string | null
          base_price: number
          capacity: number
          category: string
          cleaning_status: string
          created_at: string
          floor: number
          id: string
          is_sample: boolean
          is_vip: boolean
          operational_status: string
          room_number: string
        }
        Insert: {
          assigned_housekeeper_id?: string | null
          base_price: number
          capacity?: number
          category: string
          cleaning_status?: string
          created_at?: string
          floor: number
          id?: string
          is_sample?: boolean
          is_vip?: boolean
          operational_status?: string
          room_number: string
        }
        Update: {
          assigned_housekeeper_id?: string | null
          base_price?: number
          capacity?: number
          category?: string
          cleaning_status?: string
          created_at?: string
          floor?: number
          id?: string
          is_sample?: boolean
          is_vip?: boolean
          operational_status?: string
          room_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_assigned_housekeeper_id_fkey"
            columns: ["assigned_housekeeper_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          booking_id: string
          booking_room_id: string | null
          charge_recorded: boolean
          completed_by: string | null
          created_at: string
          customer_id: string | null
          guest_note: string | null
          id: string
          price_consent_status: string
          proposed_price: number | null
          quantity: number
          rejection_reason: string | null
          requested_date: string | null
          requested_time: string | null
          reviewed_by: string | null
          service_id: string
          service_name_snapshot: string
          staff_reply: string | null
          status: string
          unit_price_snapshot: number
          updated_at: string
        }
        Insert: {
          booking_id: string
          booking_room_id?: string | null
          charge_recorded?: boolean
          completed_by?: string | null
          created_at?: string
          customer_id?: string | null
          guest_note?: string | null
          id?: string
          price_consent_status?: string
          proposed_price?: number | null
          quantity?: number
          rejection_reason?: string | null
          requested_date?: string | null
          requested_time?: string | null
          reviewed_by?: string | null
          service_id: string
          service_name_snapshot: string
          staff_reply?: string | null
          status?: string
          unit_price_snapshot: number
          updated_at?: string
        }
        Update: {
          booking_id?: string
          booking_room_id?: string | null
          charge_recorded?: boolean
          completed_by?: string | null
          created_at?: string
          customer_id?: string | null
          guest_note?: string | null
          id?: string
          price_consent_status?: string
          proposed_price?: number | null
          quantity?: number
          rejection_reason?: string | null
          requested_date?: string | null
          requested_time?: string | null
          reviewed_by?: string | null
          service_id?: string
          service_name_snapshot?: string
          staff_reply?: string | null
          status?: string
          unit_price_snapshot?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_booking_room_id_fkey"
            columns: ["booking_room_id"]
            isOneToOne: false
            referencedRelation: "booking_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          price: number
          show_on_public_site: boolean
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          price: number
          show_on_public_site?: boolean
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          show_on_public_site?: boolean
        }
        Relationships: []
      }
      site_content: {
        Row: {
          content_ru: Json
          content_uz: Json
          id: string
          is_published: boolean
          section_key: string
          title_ru: string
          title_uz: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content_ru?: Json
          content_uz?: Json
          id?: string
          is_published?: boolean
          section_key: string
          title_ru?: string
          title_uz?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content_ru?: Json
          content_uz?: Json
          id?: string
          is_published?: boolean
          section_key?: string
          title_ru?: string
          title_uz?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_content_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          auth_user_id: string | null
          base_salary: number
          created_at: string
          email: string | null
          email_verified: boolean
          full_name: string
          id: string
          is_active: boolean
          login: string
          must_change_password: boolean
          password_hash: string | null
          role: string
          session_version: number
          shift_label: string
          work_days: number
        }
        Insert: {
          auth_user_id?: string | null
          base_salary?: number
          created_at?: string
          email?: string | null
          email_verified?: boolean
          full_name: string
          id?: string
          is_active?: boolean
          login: string
          must_change_password?: boolean
          password_hash?: string | null
          role: string
          session_version?: number
          shift_label?: string
          work_days?: number
        }
        Update: {
          auth_user_id?: string | null
          base_salary?: number
          created_at?: string
          email?: string | null
          email_verified?: boolean
          full_name?: string
          id?: string
          is_active?: boolean
          login?: string
          must_change_password?: boolean
          password_hash?: string | null
          role?: string
          session_version?: number
          shift_label?: string
          work_days?: number
        }
        Relationships: []
      }
      staff_sessions: {
        Row: {
          created_at: string
          id: string
          is_revoked: boolean
          last_seen_at: string
          revoked_at: string | null
          staff_id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_revoked?: boolean
          last_seen_at?: string
          revoked_at?: string | null
          staff_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          is_revoked?: boolean
          last_seen_at?: string
          revoked_at?: string | null
          staff_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_sessions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      register_customer_account: {
        Args: {
          p_email?: string
          p_full_name: string
          p_password: string
          p_phone: string
        }
        Returns: {
          email: string
          full_name: string
          id: string
          phone: string
        }[]
      }
      set_customer_password: {
        Args: {
          p_customer_id: string
          p_must_change?: boolean
          p_new_password: string
        }
        Returns: undefined
      }
      set_staff_password: {
        Args: {
          p_must_change?: boolean
          p_new_password: string
          p_staff_id: string
        }
        Returns: undefined
      }
      verify_customer_password: {
        Args: { p_password: string; p_phone: string }
        Returns: {
          email: string
          email_verified: boolean
          full_name: string
          guest_id: string
          id: string
          is_blocked: boolean
          must_change_password: boolean
          phone: string
          session_version: number
        }[]
      }
      verify_staff_password: {
        Args: { p_login: string; p_password: string }
        Returns: {
          full_name: string
          id: string
          is_active: boolean
          login: string
          must_change_password: boolean
          role: string
          session_version: number
          shift_label: string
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
