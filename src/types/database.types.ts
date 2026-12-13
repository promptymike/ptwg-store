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
      account_deletion_requests: {
        Row: {
          anonymized_subject: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          email: string
          id: string
          reason: string | null
          requested_at: string
          scheduled_for: string
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          anonymized_subject?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          email: string
          id?: string
          reason?: string | null
          requested_at?: string
          scheduled_for?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          anonymized_subject?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          reason?: string | null
          requested_at?: string
          scheduled_for?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_allowlist: {
        Row: {
          created_at: string
          email: string
          id: string
          is_active: boolean
          note: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_active?: boolean
          note?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          note?: string
        }
        Relationships: []
      }
      affiliate_referrals: {
        Row: {
          affiliate_id: string
          commission: number
          created_at: string
          customer_email: string
          gross_amount: number
          id: number
          original_commission: number
          original_gross_amount: number
          order_id: string | null
          status: string
        }
        Insert: {
          affiliate_id: string
          commission: number
          created_at?: string
          customer_email: string
          gross_amount: number
          id?: number
          original_commission: number
          original_gross_amount: number
          order_id?: string | null
          status?: string
        }
        Update: {
          affiliate_id?: string
          commission?: number
          created_at?: string
          customer_email?: string
          gross_amount?: number
          id?: number
          original_commission?: number
          original_gross_amount?: number
          order_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_referrals_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_referrals_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          code: string
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string
          percent_commission: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string
          percent_commission?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string
          percent_commission?: number
          updated_at?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          amount: number | null
          created_at: string
          event_name: string
          experiment_key: string | null
          id: number
          path: string | null
          product_id: string | null
          properties: Json
          referrer: string | null
          surface: string | null
          user_agent: string | null
          user_id: string | null
          variant: string | null
          visitor_id: string
        }
        Insert: {
          amount?: number | null
          created_at?: string
          event_name: string
          experiment_key?: string | null
          id?: number
          path?: string | null
          product_id?: string | null
          properties?: Json
          referrer?: string | null
          surface?: string | null
          user_agent?: string | null
          user_id?: string | null
          variant?: string | null
          visitor_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          event_name?: string
          experiment_key?: string | null
          id?: number
          path?: string | null
          product_id?: string | null
          properties?: Json
          referrer?: string | null
          surface?: string | null
          user_agent?: string | null
          user_id?: string | null
          variant?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string | null
          body: string
          cover_path: string | null
          created_at: string
          excerpt: string
          id: string
          published_at: string | null
          reading_minutes: number
          related_product_ids: string[]
          slug: string
          status: Database["public"]["Enums"]["blog_post_status"]
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          body?: string
          cover_path?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          published_at?: string | null
          reading_minutes?: number
          related_product_ids?: string[]
          slug: string
          status?: Database["public"]["Enums"]["blog_post_status"]
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          cover_path?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          published_at?: string | null
          reading_minutes?: number
          related_product_ids?: string[]
          slug?: string
          status?: Database["public"]["Enums"]["blog_post_status"]
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bundle_products: {
        Row: {
          bundle_id: string
          position: number
          product_id: string
        }
        Insert: {
          bundle_id: string
          position?: number
          product_id: string
        }
        Update: {
          bundle_id?: string
          position?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bundle_products_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "bundles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      bundles: {
        Row: {
          accent: string
          compare_at_price: number | null
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          perks: string[]
          price: number
          slug: string
          sort_order: number
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string
        }
        Insert: {
          accent?: string
          compare_at_price?: number | null
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          perks?: string[]
          price: number
          slug: string
          sort_order?: number
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Update: {
          accent?: string
          compare_at_price?: number | null
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          perks?: string[]
          price?: number
          slug?: string
          sort_order?: number
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cart_abandonment_sends: {
        Row: {
          channel: string
          email: string
          id: string
          sent_at: string
          user_id: string
        }
        Insert: {
          channel: string
          email: string
          id?: string
          sent_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          email?: string
          id?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      content_pages: {
        Row: {
          body: string
          created_at: string
          description: string
          id: string
          is_published: boolean
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          created_at?: string
          description?: string
          id?: string
          is_published?: boolean
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          description?: string
          id?: string
          is_published?: boolean
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      coupon_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          label: string
          max_redemptions: number | null
          percent_off: number
          redemption_count: number
          starts_at: string | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string
          max_redemptions?: number | null
          percent_off: number
          redemption_count?: number
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string
          max_redemptions?: number | null
          percent_off?: number
          redemption_count?: number
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          created_at: string
          discount_amount: number
          id: string
          order_id: string
          stripe_checkout_session_id: string
          user_id: string
        }
        Insert: {
          coupon_id: string
          created_at?: string
          discount_amount?: number
          id?: string
          order_id: string
          stripe_checkout_session_id: string
          user_id: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          discount_amount?: number
          id?: string
          order_id?: string
          stripe_checkout_session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupon_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          expires_at: string | null
          headers: Json
          html_body: string
          id: string
          last_attempt_at: string | null
          last_error: string | null
          max_attempts: number
          message_key: string
          message_type: string
          next_attempt_at: string
          order_id: string | null
          provider_event_at: string | null
          recipient_email: string
          recipient_user_id: string | null
          reply_to: string | null
          resend_email_id: string | null
          sent_at: string | null
          status: string
          subject: string
          support_request_id: string | null
          tags: Json
          text_body: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          expires_at?: string | null
          headers?: Json
          html_body: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          max_attempts?: number
          message_key: string
          message_type: string
          next_attempt_at?: string
          order_id?: string | null
          provider_event_at?: string | null
          recipient_email: string
          recipient_user_id?: string | null
          reply_to?: string | null
          resend_email_id?: string | null
          sent_at?: string | null
          status?: string
          subject: string
          support_request_id?: string | null
          tags?: Json
          text_body?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          expires_at?: string | null
          headers?: Json
          html_body?: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          max_attempts?: number
          message_key?: string
          message_type?: string
          next_attempt_at?: string
          order_id?: string | null
          provider_event_at?: string | null
          recipient_email?: string
          recipient_user_id?: string | null
          reply_to?: string | null
          resend_email_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          support_request_id?: string | null
          tags?: Json
          text_body?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_support_request_id_fkey"
            columns: ["support_request_id"]
            isOneToOne: false
            referencedRelation: "support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      email_webhook_events: {
        Row: {
          event_type: string
          id: string
          payload: Json
          processed_at: string
          provider_event_id: string
          resend_email_id: string | null
        }
        Insert: {
          event_type: string
          id?: string
          payload: Json
          processed_at?: string
          provider_event_id: string
          resend_email_id?: string | null
        }
        Update: {
          event_type?: string
          id?: string
          payload?: Json
          processed_at?: string
          provider_event_id?: string
          resend_email_id?: string | null
        }
        Relationships: []
      }
      faq_items: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_published: boolean
          question: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          answer: string
          created_at?: string
          id?: string
          is_published?: boolean
          question: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_published?: boolean
          question?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      gift_codes: {
        Row: {
          amount_minor: number
          code: string
          created_at: string
          currency: string
          digital_delivery_consent_at: string | null
          expires_at: string | null
          id: string
          message: string | null
          purchaser_email: string
          recipient_email: string | null
          recipient_name: string | null
          redeemed_at: string | null
          redeemed_by_user_id: string | null
          redeemed_order_id: string | null
          status: Database["public"]["Enums"]["gift_code_status"]
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          terms_version: string | null
          updated_at: string
        }
        Insert: {
          amount_minor: number
          code: string
          created_at?: string
          currency?: string
          digital_delivery_consent_at?: string | null
          expires_at?: string | null
          id?: string
          message?: string | null
          purchaser_email: string
          recipient_email?: string | null
          recipient_name?: string | null
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          redeemed_order_id?: string | null
          status?: Database["public"]["Enums"]["gift_code_status"]
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          code?: string
          created_at?: string
          currency?: string
          digital_delivery_consent_at?: string | null
          expires_at?: string | null
          id?: string
          message?: string | null
          purchaser_email?: string
          recipient_email?: string | null
          recipient_name?: string | null
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          redeemed_order_id?: string | null
          status?: Database["public"]["Enums"]["gift_code_status"]
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_codes_redeemed_order_id_fkey"
            columns: ["redeemed_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_emails: {
        Row: {
          attachments: Json
          created_at: string
          headers: Json
          html_body: string | null
          id: string
          message_id: string | null
          processed_at: string | null
          processing_error: string | null
          processing_status: string
          provider_event_id: string
          recipients: string[]
          resend_email_id: string
          sender_email: string
          sender_name: string | null
          subject: string
          support_request_id: string | null
          text_body: string | null
          updated_at: string
        }
        Insert: {
          attachments?: Json
          created_at?: string
          headers?: Json
          html_body?: string | null
          id?: string
          message_id?: string | null
          processed_at?: string | null
          processing_error?: string | null
          processing_status?: string
          provider_event_id: string
          recipients?: string[]
          resend_email_id: string
          sender_email: string
          sender_name?: string | null
          subject?: string
          support_request_id?: string | null
          text_body?: string | null
          updated_at?: string
        }
        Update: {
          attachments?: Json
          created_at?: string
          headers?: Json
          html_body?: string | null
          id?: string
          message_id?: string | null
          processed_at?: string | null
          processing_error?: string | null
          processing_status?: string
          provider_event_id?: string
          recipients?: string[]
          resend_email_id?: string
          sender_email?: string
          sender_name?: string | null
          subject?: string
          support_request_id?: string | null
          text_body?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbound_emails_support_request_id_fkey"
            columns: ["support_request_id"]
            isOneToOne: false
            referencedRelation: "support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      library_items: {
        Row: {
          created_at: string
          download_count: number
          id: string
          instance_path: string | null
          last_downloaded_at: string | null
          order_id: string | null
          product_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          download_count?: number
          id?: string
          instance_path?: string | null
          last_downloaded_at?: string | null
          order_id?: string | null
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          download_count?: number
          id?: string
          instance_path?: string | null
          last_downloaded_at?: string | null
          order_id?: string | null
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_sends: {
        Row: {
          campaign: string
          id: number
          resend_message_id: string | null
          sent_at: string
          subscriber_id: string
        }
        Insert: {
          campaign: string
          id?: number
          resend_message_id?: string | null
          sent_at?: string
          subscriber_id: string
        }
        Update: {
          campaign?: string
          id?: number
          resend_message_id?: string | null
          sent_at?: string
          subscriber_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_sends_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "newsletter_subscribers"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          consent: boolean
          consent_version: string | null
          consented_at: string | null
          created_at: string
          email: string
          id: string
          resend_contact_id: string | null
          source: string
          unsubscribe_token: string
          unsubscribed_at: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          consent?: boolean
          consent_version?: string | null
          consented_at?: string | null
          created_at?: string
          email: string
          id?: string
          resend_contact_id?: string | null
          source?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          consent?: boolean
          consent_version?: string | null
          consented_at?: string | null
          created_at?: string
          email?: string
          id?: string
          resend_contact_id?: string | null
          source?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_subscribers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          product_name: string
          quantity?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          coupon_code: string | null
          coupon_discount_amount: number
          created_at: string
          currency: string
          digital_delivery_consent_at: string | null
          dispute_resolved_at: string | null
          dispute_status: string | null
          disputed_at: string | null
          email: string
          id: string
          landing_page: string | null
          order_bump_discount_amount: number
          order_bump_product_id: string | null
          payment_failed_at: string | null
          payment_failure_reason: string | null
          referrer: string | null
          refund_amount: number | null
          refund_reason: string | null
          refunded_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_dispute_id: string | null
          stripe_payment_intent_id: string | null
          stripe_refund_id: string | null
          subtotal: number
          terms_version: string | null
          total: number
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          fbclid: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          coupon_code?: string | null
          coupon_discount_amount?: number
          created_at?: string
          currency?: string
          digital_delivery_consent_at?: string | null
          dispute_resolved_at?: string | null
          dispute_status?: string | null
          disputed_at?: string | null
          email: string
          id?: string
          landing_page?: string | null
          order_bump_discount_amount?: number
          order_bump_product_id?: string | null
          payment_failed_at?: string | null
          payment_failure_reason?: string | null
          referrer?: string | null
          refund_amount?: number | null
          refund_reason?: string | null
          refunded_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_dispute_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
          subtotal?: number
          terms_version?: string | null
          total?: number
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          fbclid?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          coupon_code?: string | null
          coupon_discount_amount?: number
          created_at?: string
          currency?: string
          digital_delivery_consent_at?: string | null
          dispute_resolved_at?: string | null
          dispute_status?: string | null
          disputed_at?: string | null
          email?: string
          id?: string
          landing_page?: string | null
          order_bump_discount_amount?: number
          order_bump_product_id?: string | null
          payment_failed_at?: string | null
          payment_failure_reason?: string | null
          referrer?: string | null
          refund_amount?: number | null
          refund_reason?: string | null
          refunded_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_dispute_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
          subtotal?: number
          terms_version?: string | null
          total?: number
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          fbclid?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_order_bump_product_id_fkey"
            columns: ["order_bump_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_feedback: {
        Row: {
          id: string
          user_id: string
          product_id: string
          rating: number
          comment: string | null
          survey_version: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          product_id: string
          rating: number
          comment?: string | null
          survey_version: number
          created_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["planner_feedback"]["Insert"]>
        Relationships: [{
          foreignKeyName: "planner_feedback_product_id_fkey"
          columns: ["product_id"]
          isOneToOne: false
          referencedRelation: "products"
          referencedColumns: ["id"]
        }]
      }
      planner_instances: {
        Row: {
          created_at: string
          data: Json
          id: string
          product_id: string
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          created_at?: string
          data?: Json
          id?: string
          product_id: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          product_id?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "planner_instances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_previews: {
        Row: {
          alt_text: string
          created_at: string
          id: string
          product_id: string
          sort_order: number
          storage_path: string
        }
        Insert: {
          alt_text?: string
          created_at?: string
          id?: string
          product_id: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          alt_text?: string
          created_at?: string
          id?: string
          product_id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_previews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          body: string
          created_at: string
          id: string
          is_verified_purchase: boolean
          order_id: string | null
          product_id: string
          rating: number
          status: Database["public"]["Enums"]["review_status"]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_verified_purchase?: boolean
          order_id?: string | null
          product_id: string
          rating: number
          status?: Database["public"]["Enums"]["review_status"]
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_verified_purchase?: boolean
          order_id?: string | null
          product_id?: string
          rating?: number
          status?: Database["public"]["Enums"]["review_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sources: {
        Row: {
          created_at: string
          drive_file_id: string
          drive_url: string
          id: string
          mime_type: string
          modified_at: string | null
          product_id: string | null
          source_stage: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          drive_file_id: string
          drive_url: string
          id?: string
          mime_type: string
          modified_at?: string | null
          product_id?: string | null
          source_stage?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          drive_file_id?: string
          drive_url?: string
          id?: string
          mime_type?: string
          modified_at?: string | null
          product_id?: string | null
          source_stage?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_sources_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          accent: string
          badge: string | null
          bestseller: boolean
          category_id: string
          compare_at_price: number | null
          cover_gradient: string
          cover_image_opacity: number
          cover_path: string | null
          created_at: string
          description: string
          featured: boolean
          featured_order: number
          file_path: string | null
          format: string
          hero_note: string
          id: string
          includes: string[]
          is_active: boolean
          last_price_drop_push_at: string | null
          last_push_announcement_at: string | null
          name: string
          pages: number
          pipeline_status: Database["public"]["Enums"]["product_pipeline_status"]
          price: number
          rating: number
          sales_label: string
          seo_description: string | null
          seo_title: string | null
          short_description: string
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["product_status"]
          stripe_price_id: string | null
          stripe_product_id: string | null
          tags: string[]
          updated_at: string
        }
        Insert: {
          accent?: string
          badge?: string | null
          bestseller?: boolean
          category_id: string
          compare_at_price?: number | null
          cover_gradient?: string
          cover_image_opacity?: number
          cover_path?: string | null
          created_at?: string
          description: string
          featured?: boolean
          featured_order?: number
          file_path?: string | null
          format: string
          hero_note?: string
          id?: string
          includes?: string[]
          is_active?: boolean
          last_price_drop_push_at?: string | null
          last_push_announcement_at?: string | null
          name: string
          pages?: number
          pipeline_status?: Database["public"]["Enums"]["product_pipeline_status"]
          price: number
          rating?: number
          sales_label?: string
          seo_description?: string | null
          seo_title?: string | null
          short_description: string
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["product_status"]
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          tags?: string[]
          updated_at?: string
        }
        Update: {
          accent?: string
          badge?: string | null
          bestseller?: boolean
          category_id?: string
          compare_at_price?: number | null
          cover_gradient?: string
          cover_image_opacity?: number
          cover_path?: string | null
          created_at?: string
          description?: string
          featured?: boolean
          featured_order?: number
          file_path?: string | null
          format?: string
          hero_note?: string
          id?: string
          includes?: string[]
          is_active?: boolean
          last_price_drop_push_at?: string | null
          last_push_announcement_at?: string | null
          name?: string
          pages?: number
          pipeline_status?: Database["public"]["Enums"]["product_pipeline_status"]
          price?: number
          rating?: number
          sales_label?: string
          seo_description?: string | null
          seo_title?: string | null
          short_description?: string
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["product_status"]
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_tester: boolean
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          is_tester?: boolean
          role?: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_tester?: boolean
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_seen_at: string
          p256dh: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_seen_at?: string
          p256dh: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_seen_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      rate_limit_buckets: {
        Row: {
          key_hash: string
          request_count: number
          scope: string
          window_started_at: string
        }
        Insert: {
          key_hash: string
          request_count?: number
          scope: string
          window_started_at?: string
        }
        Update: {
          key_hash?: string
          request_count?: number
          scope?: string
          window_started_at?: string
        }
        Relationships: []
      }
      review_request_sends: {
        Row: {
          email: string
          id: string
          product_id: string
          sent_at: string
          user_id: string
        }
        Insert: {
          email: string
          id?: string
          product_id: string
          sent_at?: string
          user_id: string
        }
        Update: {
          email?: string
          id?: string
          product_id?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_request_sends_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      site_sections: {
        Row: {
          body: string
          created_at: string
          cta_href: string | null
          cta_label: string | null
          description: string
          eyebrow: string
          id: string
          is_published: boolean
          section_key: string
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          description?: string
          eyebrow?: string
          id?: string
          is_published?: boolean
          section_key: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          description?: string
          eyebrow?: string
          id?: string
          is_published?: boolean
          section_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          checkout_session_id: string
          created_at: string
          event_type: string
          id: string
        }
        Insert: {
          checkout_session_id: string
          created_at?: string
          event_type: string
          id: string
        }
        Update: {
          checkout_session_id?: string
          created_at?: string
          event_type?: string
          id?: string
        }
        Relationships: []
      }
      support_request_events: {
        Row: {
          author: string
          body: string | null
          created_at: string
          id: string
          kind: string
          new_status: string | null
          old_status: string | null
          request_id: string
        }
        Insert: {
          author: string
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          new_status?: string | null
          old_status?: string | null
          request_id: string
        }
        Update: {
          author?: string
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          new_status?: string | null
          old_status?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          created_at: string
          email: string
          handled_at: string | null
          id: string
          message: string
          name: string
          order_ref: string | null
          public_token: string
          status: string
          ticket_number: string
          topic: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email: string
          handled_at?: string | null
          id?: string
          message: string
          name?: string
          order_ref?: string | null
          public_token?: string
          status?: string
          ticket_number?: string
          topic?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          handled_at?: string | null
          id?: string
          message?: string
          name?: string
          order_ref?: string | null
          public_token?: string
          status?: string
          ticket_number?: string
          topic?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      tester_feedback: {
        Row: {
          admin_note: string | null
          category: string
          created_at: string
          id: string
          message: string
          page_url: string
          reviewed_at: string | null
          reviewed_by: string | null
          screenshot_path: string | null
          status: string
          user_agent: string | null
          user_id: string
          viewport: string | null
        }
        Insert: {
          admin_note?: string | null
          category?: string
          created_at?: string
          id?: string
          message: string
          page_url: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_path?: string | null
          status?: string
          user_agent?: string | null
          user_id: string
          viewport?: string | null
        }
        Update: {
          admin_note?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          page_url?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_path?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string
          viewport?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tester_feedback_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tester_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          author: string
          created_at: string
          id: string
          is_published: boolean
          quote: string
          role: string
          score: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          author: string
          created_at?: string
          id?: string
          is_published?: boolean
          quote: string
          role?: string
          score?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          author?: string
          created_at?: string
          id?: string
          is_published?: boolean
          quote?: string
          role?: string
          score?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          added_at: string
          product_id: string
          user_id: string
        }
        Insert: {
          added_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      increment_funnel_count: {
        Args: { p_event_name: string; p_utm_campaign: string; p_utm_content: string }
        Returns: undefined
      }
      apply_stripe_refund: {
        Args: {
          p_event_id: string
          p_event_type: string
          p_fully_refunded: boolean
          p_payment_intent_id: string
          p_refund_amount: number
          p_refund_id: string
          p_refund_reason: string
          p_refunded_at: string
        }
        Returns: {
          order_id: string
          revoked_instance_paths: string[]
          revoked_item_count: number
          user_id: string
        }[]
      }
      consume_rate_limit: {
        Args: {
          p_key_hash: string
          p_limit: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: {
          allowed: boolean
          retry_after_seconds: number
        }[]
      }
      fulfill_stripe_checkout_order_exact: Database["public"]["Functions"]["fulfill_stripe_checkout_order"]
      record_coupon_redemption_exact: Database["public"]["Functions"]["record_coupon_redemption"]
      apply_stripe_refund_exact: Database["public"]["Functions"]["apply_stripe_refund"]
      fulfill_stripe_checkout_order: {
        Args: {
          p_coupon_code: string
          p_coupon_discount_amount: number
          p_currency: string
          p_digital_delivery_consent_at: string
          p_email: string
          p_event_id: string
          p_event_type: string
          p_items: Json
          p_landing_page: string
          p_order_bump_discount_amount: number
          p_order_bump_product_id: string
          p_referrer: string
          p_stripe_checkout_session_id: string
          p_stripe_customer_id: string
          p_stripe_payment_intent_id: string
          p_subtotal: number
          p_terms_version: string
          p_total: number
          p_user_id: string
          p_utm_campaign: string
          p_utm_content: string
          p_utm_medium: string
          p_utm_source: string
          p_utm_term: string
        }
        Returns: {
          order_id: string
          was_created: boolean
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      record_coupon_redemption: {
        Args: {
          p_code: string
          p_discount_amount: number
          p_order_id: string
          p_session_id: string
          p_user_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      blog_post_status: "draft" | "published" | "archived"
      gift_code_status:
        | "pending"
        | "issued"
        | "redeemed"
        | "refunded"
        | "expired"
      order_status: "new" | "paid" | "fulfilled" | "cancelled" | "refunded"
      product_pipeline_status: "working" | "refining" | "ready" | "published"
      product_status: "draft" | "published" | "archived"
      review_status: "pending" | "approved" | "rejected"
      user_role: "admin" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      blog_post_status: ["draft", "published", "archived"],
      gift_code_status: [
        "pending",
        "issued",
        "redeemed",
        "refunded",
        "expired",
      ],
      order_status: ["new", "paid", "fulfilled", "cancelled", "refunded"],
      product_pipeline_status: ["working", "refining", "ready", "published"],
      product_status: ["draft", "published", "archived"],
      review_status: ["pending", "approved", "rejected"],
      user_role: ["admin", "user"],
    },
  },
} as const
