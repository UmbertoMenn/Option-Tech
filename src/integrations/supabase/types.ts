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
      admin_notification_preferences: {
        Row: {
          admin_user_id: string
          created_at: string
          id: string
          notify_email: boolean
          notify_telegram: boolean
          target_user_id: string
        }
        Insert: {
          admin_user_id: string
          created_at?: string
          id?: string
          notify_email?: boolean
          notify_telegram?: boolean
          target_user_id: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          id?: string
          notify_email?: boolean
          notify_telegram?: boolean
          target_user_id?: string
        }
        Relationships: []
      }
      alert_configs: {
        Row: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          cooldown_minutes: number | null
          created_at: string | null
          enabled: boolean | null
          id: string
          threshold_pct: number | null
          ticker: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          cooldown_minutes?: number | null
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          threshold_pct?: number | null
          ticker?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          alert_type?: Database["public"]["Enums"]["alert_type"]
          cooldown_minutes?: number | null
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          threshold_pct?: number | null
          ticker?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      alert_states: {
        Row: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          current_state:
            | Database["public"]["Enums"]["alert_state_status"]
            | null
          id: string
          last_alerted_at: string | null
          portfolio_id: string | null
          position_key: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          current_state?:
            | Database["public"]["Enums"]["alert_state_status"]
            | null
          id?: string
          last_alerted_at?: string | null
          portfolio_id?: string | null
          position_key: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          alert_type?: Database["public"]["Enums"]["alert_type"]
          current_state?:
            | Database["public"]["Enums"]["alert_state_status"]
            | null
          id?: string
          last_alerted_at?: string | null
          portfolio_id?: string | null
          position_key?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_states_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          created_at: string | null
          current_value: number | null
          direction: string | null
          id: string
          message: string
          option_expiry: string | null
          option_type: string | null
          portfolio_id: string | null
          read_at: string | null
          severity: Database["public"]["Enums"]["alert_severity"] | null
          strategy_type: string | null
          strike_price: number | null
          threshold_value: number | null
          ticker: string
          underlying_price: number | null
          user_id: string
        }
        Insert: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          created_at?: string | null
          current_value?: number | null
          direction?: string | null
          id?: string
          message: string
          option_expiry?: string | null
          option_type?: string | null
          portfolio_id?: string | null
          read_at?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"] | null
          strategy_type?: string | null
          strike_price?: number | null
          threshold_value?: number | null
          ticker: string
          underlying_price?: number | null
          user_id: string
        }
        Update: {
          alert_type?: Database["public"]["Enums"]["alert_type"]
          created_at?: string | null
          current_value?: number | null
          direction?: string | null
          id?: string
          message?: string
          option_expiry?: string | null
          option_type?: string | null
          portfolio_id?: string | null
          read_at?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"] | null
          strategy_type?: string | null
          strike_price?: number | null
          threshold_value?: number | null
          ticker?: string
          underlying_price?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      archived_underlyings: {
        Row: {
          created_at: string | null
          display_name: string
          id: string
          portfolio_id: string
          underlying_key: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          display_name: string
          id?: string
          portfolio_id: string
          underlying_key: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          display_name?: string
          id?: string
          portfolio_id?: string
          underlying_key?: string
          user_id?: string
        }
        Relationships: []
      }
      backtest_configs: {
        Row: {
          config: Json
          created_at: string
          id: string
          name: string
          strategy_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          config: Json
          created_at?: string
          id?: string
          name: string
          strategy_id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          name?: string
          strategy_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      benchmark_prices: {
        Row: {
          close_price: number
          created_at: string
          id: string
          price_date: string
          ticker: string
        }
        Insert: {
          close_price: number
          created_at?: string
          id?: string
          price_date: string
          ticker: string
        }
        Update: {
          close_price?: number
          created_at?: string
          id?: string
          price_date?: string
          ticker?: string
        }
        Relationships: []
      }
      bond_overrides: {
        Row: {
          coupon_rate_pct: number | null
          created_at: string | null
          frequency: number
          id: string
          isin: string
          maturity_date: string | null
          portfolio_id: string
          updated_at: string | null
        }
        Insert: {
          coupon_rate_pct?: number | null
          created_at?: string | null
          frequency?: number
          id?: string
          isin: string
          maturity_date?: string | null
          portfolio_id: string
          updated_at?: string | null
        }
        Update: {
          coupon_rate_pct?: number | null
          created_at?: string | null
          frequency?: number
          id?: string
          isin?: string
          maturity_date?: string | null
          portfolio_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bond_overrides_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      call_buyback_alerts: {
        Row: {
          alert_mode: string
          buyback_id: string | null
          cooldown_minutes: number
          created_at: string
          enabled: boolean
          expiry_date: string
          gain_threshold_pct: number | null
          id: string
          loss_threshold_pct: number | null
          portfolio_id: string
          price_direction: string | null
          price_target: number | null
          scope: string
          strike: number
          underlying: string
          updated_at: string
        }
        Insert: {
          alert_mode?: string
          buyback_id?: string | null
          cooldown_minutes?: number
          created_at?: string
          enabled?: boolean
          expiry_date: string
          gain_threshold_pct?: number | null
          id?: string
          loss_threshold_pct?: number | null
          portfolio_id: string
          price_direction?: string | null
          price_target?: number | null
          scope: string
          strike: number
          underlying: string
          updated_at?: string
        }
        Update: {
          alert_mode?: string
          buyback_id?: string | null
          cooldown_minutes?: number
          created_at?: string
          enabled?: boolean
          expiry_date?: string
          gain_threshold_pct?: number | null
          id?: string
          loss_threshold_pct?: number | null
          portfolio_id?: string
          price_direction?: string | null
          price_target?: number | null
          scope?: string
          strike?: number
          underlying?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_buyback_alerts_buyback_id_fkey"
            columns: ["buyback_id"]
            isOneToOne: false
            referencedRelation: "call_buybacks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_buyback_alerts_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      call_buybacks: {
        Row: {
          buyback_date: string
          buyback_price: number
          created_at: string
          currency: string
          descriptor: string
          exchange_rate: number
          expiry_date: string
          id: string
          included_in_netting: boolean
          manually_edited: boolean
          market_price: number | null
          market_price_updated_at: string | null
          portfolio_id: string
          quantity: number
          resell_date: string | null
          resell_price: number | null
          resold_quantity: number
          strike: number
          underlying: string
          updated_at: string
        }
        Insert: {
          buyback_date: string
          buyback_price: number
          created_at?: string
          currency?: string
          descriptor: string
          exchange_rate?: number
          expiry_date: string
          id?: string
          included_in_netting?: boolean
          manually_edited?: boolean
          market_price?: number | null
          market_price_updated_at?: string | null
          portfolio_id: string
          quantity: number
          resell_date?: string | null
          resell_price?: number | null
          resold_quantity?: number
          strike: number
          underlying: string
          updated_at?: string
        }
        Update: {
          buyback_date?: string
          buyback_price?: number
          created_at?: string
          currency?: string
          descriptor?: string
          exchange_rate?: number
          expiry_date?: string
          id?: string
          included_in_netting?: boolean
          manually_edited?: boolean
          market_price?: number | null
          market_price_updated_at?: string | null
          portfolio_id?: string
          quantity?: number
          resell_date?: string | null
          resell_price?: number | null
          resold_quantity?: number
          strike?: number
          underlying?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_buybacks_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      call_resell_ledger: {
        Row: {
          applied_quantity: number
          created_at: string
          descriptor: string
          id: string
          portfolio_id: string
          quantity: number
          resell_date: string
          resell_price: number
        }
        Insert: {
          applied_quantity?: number
          created_at?: string
          descriptor: string
          id?: string
          portfolio_id: string
          quantity: number
          resell_date: string
          resell_price: number
        }
        Update: {
          applied_quantity?: number
          created_at?: string
          descriptor?: string
          id?: string
          portfolio_id?: string
          quantity?: number
          resell_date?: string
          resell_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "call_resell_ledger_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_basis_trades: {
        Row: {
          asset_type: string | null
          attribution_price_source: string | null
          basis_key: string
          commission_eur: number | null
          created_at: string
          currency: string | null
          exchange_rate: number | null
          expiry_date: string | null
          gross_eur: number | null
          id: string
          intrinsic_per_share: number | null
          kind: string
          option_type: string | null
          portfolio_id: string
          price: number
          quantity: number
          side: string
          strike: number | null
          time_value_per_share: number | null
          trade_date: string
          underlying_key: string | null
          underlying_price: number | null
        }
        Insert: {
          asset_type?: string | null
          attribution_price_source?: string | null
          basis_key: string
          commission_eur?: number | null
          created_at?: string
          currency?: string | null
          exchange_rate?: number | null
          expiry_date?: string | null
          gross_eur?: number | null
          id?: string
          intrinsic_per_share?: number | null
          kind?: string
          option_type?: string | null
          portfolio_id: string
          price: number
          quantity: number
          side: string
          strike?: number | null
          time_value_per_share?: number | null
          trade_date: string
          underlying_key?: string | null
          underlying_price?: number | null
        }
        Update: {
          asset_type?: string | null
          attribution_price_source?: string | null
          basis_key?: string
          commission_eur?: number | null
          created_at?: string
          currency?: string | null
          exchange_rate?: number | null
          expiry_date?: string | null
          gross_eur?: number | null
          id?: string
          intrinsic_per_share?: number | null
          kind?: string
          option_type?: string | null
          portfolio_id?: string
          price?: number
          quantity?: number
          side?: string
          strike?: number | null
          time_value_per_share?: number | null
          trade_date?: string
          underlying_key?: string | null
          underlying_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_basis_trades_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      covered_call_premiums: {
        Row: {
          contracts_count: number
          created_at: string
          first_operation_date: string | null
          id: string
          last_operation_date: string | null
          net_per_share: number
          option_symbol: string
          orders_json: Json
          portfolio_id: string
          ticker: string
          transaction_cost: number
          underlying: string
          updated_at: string
        }
        Insert: {
          contracts_count?: number
          created_at?: string
          first_operation_date?: string | null
          id?: string
          last_operation_date?: string | null
          net_per_share?: number
          option_symbol?: string
          orders_json?: Json
          portfolio_id: string
          ticker: string
          transaction_cost?: number
          underlying: string
          updated_at?: string
        }
        Update: {
          contracts_count?: number
          created_at?: string
          first_operation_date?: string | null
          id?: string
          last_operation_date?: string | null
          net_per_share?: number
          option_symbol?: string
          orders_json?: Json
          portfolio_id?: string
          ticker?: string
          transaction_cost?: number
          underlying?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "covered_call_premiums_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      deposits: {
        Row: {
          amount: number
          created_at: string
          deposit_date: string
          description: string | null
          id: string
          portfolio_id: string
          source: string
          updated_at: string
        }
        Insert: {
          amount?: number
          created_at?: string
          deposit_date: string
          description?: string | null
          id?: string
          portfolio_id: string
          source?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          deposit_date?: string
          description?: string | null
          id?: string
          portfolio_id?: string
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposits_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      derivative_overrides: {
        Row: {
          bought_call_id: string | null
          bought_put_id: string | null
          created_at: string
          id: string
          linked_stock_id: string | null
          override_type: string
          portfolio_id: string
          position_id: string | null
          sold_call_id: string | null
          sold_put_id: string | null
          strategy_type: string | null
          target_category: string | null
          updated_at: string
        }
        Insert: {
          bought_call_id?: string | null
          bought_put_id?: string | null
          created_at?: string
          id?: string
          linked_stock_id?: string | null
          override_type: string
          portfolio_id: string
          position_id?: string | null
          sold_call_id?: string | null
          sold_put_id?: string | null
          strategy_type?: string | null
          target_category?: string | null
          updated_at?: string
        }
        Update: {
          bought_call_id?: string | null
          bought_put_id?: string | null
          created_at?: string
          id?: string
          linked_stock_id?: string | null
          override_type?: string
          portfolio_id?: string
          position_id?: string | null
          sold_call_id?: string | null
          sold_put_id?: string | null
          strategy_type?: string | null
          target_category?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "derivative_overrides_bought_call_id_fkey"
            columns: ["bought_call_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derivative_overrides_bought_put_id_fkey"
            columns: ["bought_put_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derivative_overrides_linked_stock_id_fkey"
            columns: ["linked_stock_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derivative_overrides_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derivative_overrides_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derivative_overrides_sold_call_id_fkey"
            columns: ["sold_call_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derivative_overrides_sold_put_id_fkey"
            columns: ["sold_put_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      derivative_strategy_history: {
        Row: {
          close_date: string
          closed_legs: Json
          config: Json
          config_id: string | null
          created_at: string
          event_kind: string
          fully_closed: boolean
          id: string
          last_seen_date: string
          overrides: Json
          portfolio_id: string
          positions: Json
          strategy_type: string
          underlying: string
          underlying_prices: Json
        }
        Insert: {
          close_date: string
          closed_legs?: Json
          config: Json
          config_id?: string | null
          created_at?: string
          event_kind: string
          fully_closed?: boolean
          id?: string
          last_seen_date: string
          overrides?: Json
          portfolio_id: string
          positions?: Json
          strategy_type: string
          underlying: string
          underlying_prices?: Json
        }
        Update: {
          close_date?: string
          closed_legs?: Json
          config?: Json
          config_id?: string | null
          created_at?: string
          event_kind?: string
          fully_closed?: boolean
          id?: string
          last_seen_date?: string
          overrides?: Json
          portfolio_id?: string
          positions?: Json
          strategy_type?: string
          underlying?: string
          underlying_prices?: Json
        }
        Relationships: [
          {
            foreignKeyName: "derivative_strategy_history_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      derivative_strategy_history_sync: {
        Row: {
          portfolio_id: string
          snapshot_count: number
          source_updated_at: string | null
          synced_at: string
        }
        Insert: {
          portfolio_id: string
          snapshot_count?: number
          source_updated_at?: string | null
          synced_at?: string
        }
        Update: {
          portfolio_id?: string
          snapshot_count?: number
          source_updated_at?: string | null
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "derivative_strategy_history_sync_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: true
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      dismissed_unresolved_tickers: {
        Row: {
          created_at: string | null
          id: string
          portfolio_id: string
          underlying: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          portfolio_id: string
          underlying: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          portfolio_id?: string
          underlying?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dismissed_unresolved_tickers_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      equity_risk_premiums: {
        Row: {
          country: string
          currency: string | null
          erp_pct: number
          source: string | null
          updated_at: string
        }
        Insert: {
          country: string
          currency?: string | null
          erp_pct: number
          source?: string | null
          updated_at?: string
        }
        Update: {
          country?: string
          currency?: string | null
          erp_pct?: number
          source?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      etf_allocations: {
        Row: {
          country_allocations: Json
          created_at: string
          currency_allocations: Json
          id: string
          is_hedged: boolean | null
          isin: string
          last_fetched_at: string
          name: string | null
          sector_allocations: Json | null
          top_holdings: Json | null
          updated_at: string
        }
        Insert: {
          country_allocations?: Json
          created_at?: string
          currency_allocations?: Json
          id?: string
          is_hedged?: boolean | null
          isin: string
          last_fetched_at?: string
          name?: string | null
          sector_allocations?: Json | null
          top_holdings?: Json | null
          updated_at?: string
        }
        Update: {
          country_allocations?: Json
          created_at?: string
          currency_allocations?: Json
          id?: string
          is_hedged?: boolean | null
          isin?: string
          last_fetched_at?: string
          name?: string | null
          sector_allocations?: Json | null
          top_holdings?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      gp_holdings: {
        Row: {
          asset_type: string
          created_at: string | null
          currency: string | null
          description: string
          exchange_rate: number | null
          id: string
          market_value: number
          portfolio_id: string
          price: number | null
          price_date: string | null
          quantity: number
          ticker_code: string | null
          updated_at: string | null
          weight_pct: number | null
        }
        Insert: {
          asset_type: string
          created_at?: string | null
          currency?: string | null
          description: string
          exchange_rate?: number | null
          id?: string
          market_value?: number
          portfolio_id: string
          price?: number | null
          price_date?: string | null
          quantity?: number
          ticker_code?: string | null
          updated_at?: string | null
          weight_pct?: number | null
        }
        Update: {
          asset_type?: string
          created_at?: string | null
          currency?: string | null
          description?: string
          exchange_rate?: number | null
          id?: string
          market_value?: number
          portfolio_id?: string
          price?: number | null
          price_date?: string | null
          quantity?: number
          ticker_code?: string | null
          updated_at?: string | null
          weight_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "gp_holdings_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_data: {
        Row: {
          average_balance: number
          created_at: string
          deposits: number
          equity_exposure_pct: number | null
          id: string
          netting_ex_cc: number
          netting_ex_cc_np: number
          netting_intrinsic_b: number | null
          netting_total: number
          portfolio_id: string
          snapshot_date: string
          snapshot_underlying_prices: Json
          total_value: number
          updated_at: string
          usd_exposure_pct: number | null
        }
        Insert: {
          average_balance?: number
          created_at?: string
          deposits?: number
          equity_exposure_pct?: number | null
          id?: string
          netting_ex_cc?: number
          netting_ex_cc_np?: number
          netting_intrinsic_b?: number | null
          netting_total?: number
          portfolio_id: string
          snapshot_date: string
          snapshot_underlying_prices?: Json
          total_value?: number
          updated_at?: string
          usd_exposure_pct?: number | null
        }
        Update: {
          average_balance?: number
          created_at?: string
          deposits?: number
          equity_exposure_pct?: number | null
          id?: string
          netting_ex_cc?: number
          netting_ex_cc_np?: number
          netting_intrinsic_b?: number | null
          netting_total?: number
          portfolio_id?: string
          snapshot_date?: string
          snapshot_underlying_prices?: Json
          total_value?: number
          updated_at?: string
          usd_exposure_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "historical_data_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_transfer_ledger: {
        Row: {
          amount_eur: number
          created_at: string
          credit_date: string
          debit_date: string
          from_gp: boolean
          id: string
          portfolio_id: string
          to_gp: boolean
          transfer_key: string
        }
        Insert: {
          amount_eur: number
          created_at?: string
          credit_date: string
          debit_date: string
          from_gp?: boolean
          id?: string
          portfolio_id: string
          to_gp?: boolean
          transfer_key: string
        }
        Update: {
          amount_eur?: number
          created_at?: string
          credit_date?: string
          debit_date?: string
          from_gp?: boolean
          id?: string
          portfolio_id?: string
          to_gp?: boolean
          transfer_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_transfer_ledger_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      isin_mappings: {
        Row: {
          created_at: string
          exchange: string | null
          industry: string | null
          isin: string
          last_verified_at: string
          sector: string | null
          source: string
          ticker: string
        }
        Insert: {
          created_at?: string
          exchange?: string | null
          industry?: string | null
          isin: string
          last_verified_at?: string
          sector?: string | null
          source: string
          ticker: string
        }
        Update: {
          created_at?: string
          exchange?: string | null
          industry?: string | null
          isin?: string
          last_verified_at?: string
          sector?: string | null
          source?: string
          ticker?: string
        }
        Relationships: []
      }
      monitoring_snapshot: {
        Row: {
          portfolio_id: string
          sections: Json
          updated_at: string
        }
        Insert: {
          portfolio_id: string
          sections?: Json
          updated_at?: string
        }
        Update: {
          portfolio_id?: string
          sections?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monitoring_snapshot_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: true
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          alert_id: string | null
          channel: string
          created_at: string | null
          error_message: string | null
          id: string
          status: string
          user_id: string
        }
        Insert: {
          alert_id?: string | null
          channel: string
          created_at?: string | null
          error_message?: string | null
          id?: string
          status: string
          user_id: string
        }
        Update: {
          alert_id?: string | null
          channel?: string
          created_at?: string | null
          error_message?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      option_listed_strikes: {
        Row: {
          expiry: string
          put_strikes: number[]
          spot: number | null
          ticker: string
          updated_at: string
        }
        Insert: {
          expiry: string
          put_strikes?: number[]
          spot?: number | null
          ticker: string
          updated_at?: string
        }
        Update: {
          expiry?: string
          put_strikes?: number[]
          spot?: number | null
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      portfolio_full_snapshots: {
        Row: {
          cash_value: number
          created_at: string | null
          derivative_overrides: Json
          gp_holdings: Json
          gp_total_value: number | null
          id: string
          portfolio_id: string
          positions: Json
          restricted_cash_value: number | null
          snapshot_date: string
          strategy_configurations: Json
          updated_at: string | null
        }
        Insert: {
          cash_value?: number
          created_at?: string | null
          derivative_overrides?: Json
          gp_holdings?: Json
          gp_total_value?: number | null
          id?: string
          portfolio_id: string
          positions?: Json
          restricted_cash_value?: number | null
          snapshot_date: string
          strategy_configurations?: Json
          updated_at?: string | null
        }
        Update: {
          cash_value?: number
          created_at?: string | null
          derivative_overrides?: Json
          gp_holdings?: Json
          gp_total_value?: number | null
          id?: string
          portfolio_id?: string
          positions?: Json
          restricted_cash_value?: number | null
          snapshot_date?: string
          strategy_configurations?: Json
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_full_snapshots_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_latest_values: {
        Row: {
          equity_exposure_pct: number
          netting_ex_cc_np: number
          netting_intrinsic_b: number | null
          netting_total: number
          portfolio_id: string
          total_value: number
          updated_at: string
          usd_exposure_pct: number
        }
        Insert: {
          equity_exposure_pct?: number
          netting_ex_cc_np?: number
          netting_intrinsic_b?: number | null
          netting_total?: number
          portfolio_id: string
          total_value?: number
          updated_at?: string
          usd_exposure_pct?: number
        }
        Update: {
          equity_exposure_pct?: number
          netting_ex_cc_np?: number
          netting_intrinsic_b?: number | null
          netting_total?: number
          portfolio_id?: string
          total_value?: number
          updated_at?: string
          usd_exposure_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_latest_values_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: true
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_movement_uploads: {
        Row: {
          file_name: string | null
          id: string
          period_end: string
          period_start: string
          portfolio_id: string
          rows_total: number
          source: string
          uploaded_at: string
        }
        Insert: {
          file_name?: string | null
          id?: string
          period_end: string
          period_start: string
          portfolio_id: string
          rows_total?: number
          source: string
          uploaded_at?: string
        }
        Update: {
          file_name?: string | null
          id?: string
          period_end?: string
          period_start?: string
          portfolio_id?: string
          rows_total?: number
          source?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_movement_uploads_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_movements: {
        Row: {
          account_id: string
          accrued_eur: number
          attribution_price_source: string | null
          bolli_eur: number
          booking_date: string | null
          causale: string | null
          causale_description: string | null
          commission_eur: number
          created_at: string
          currency: string | null
          description: string | null
          descriptor: string | null
          effective_date: string
          exchange_rate: number | null
          expiry_date: string | null
          fx_commission_eur: number
          gross_eur: number
          id: string
          intrinsic_per_share: number | null
          isin: string | null
          kind: string
          manual_time_value_per_share: number | null
          net_eur: number
          operation_date: string | null
          operation_id: string | null
          option_type: string | null
          period_end: string | null
          period_start: string | null
          portfolio_id: string
          position_side: string | null
          price: number | null
          quantity: number | null
          row_key: string
          scope: string
          source: string
          strike: number | null
          tax_eur: number
          time_value_per_share: number | null
          underlying_key: string | null
          underlying_price: number | null
          underlying_ticker: string | null
          unexplained_charge_eur: number
          updated_at: string
          value_date: string | null
        }
        Insert: {
          account_id: string
          accrued_eur?: number
          attribution_price_source?: string | null
          bolli_eur?: number
          booking_date?: string | null
          causale?: string | null
          causale_description?: string | null
          commission_eur?: number
          created_at?: string
          currency?: string | null
          description?: string | null
          descriptor?: string | null
          effective_date: string
          exchange_rate?: number | null
          expiry_date?: string | null
          fx_commission_eur?: number
          gross_eur?: number
          id?: string
          intrinsic_per_share?: number | null
          isin?: string | null
          kind: string
          manual_time_value_per_share?: number | null
          net_eur?: number
          operation_date?: string | null
          operation_id?: string | null
          option_type?: string | null
          period_end?: string | null
          period_start?: string | null
          portfolio_id: string
          position_side?: string | null
          price?: number | null
          quantity?: number | null
          row_key: string
          scope?: string
          source: string
          strike?: number | null
          tax_eur?: number
          time_value_per_share?: number | null
          underlying_key?: string | null
          underlying_price?: number | null
          underlying_ticker?: string | null
          unexplained_charge_eur?: number
          updated_at?: string
          value_date?: string | null
        }
        Update: {
          account_id?: string
          accrued_eur?: number
          attribution_price_source?: string | null
          bolli_eur?: number
          booking_date?: string | null
          causale?: string | null
          causale_description?: string | null
          commission_eur?: number
          created_at?: string
          currency?: string | null
          description?: string | null
          descriptor?: string | null
          effective_date?: string
          exchange_rate?: number | null
          expiry_date?: string | null
          fx_commission_eur?: number
          gross_eur?: number
          id?: string
          intrinsic_per_share?: number | null
          isin?: string | null
          kind?: string
          manual_time_value_per_share?: number | null
          net_eur?: number
          operation_date?: string | null
          operation_id?: string | null
          option_type?: string | null
          period_end?: string | null
          period_start?: string | null
          portfolio_id?: string
          position_side?: string | null
          price?: number | null
          quantity?: number | null
          row_key?: string
          scope?: string
          source?: string
          strike?: number | null
          tax_eur?: number
          time_value_per_share?: number | null
          underlying_key?: string | null
          underlying_price?: number | null
          underlying_ticker?: string | null
          unexplained_charge_eur?: number
          updated_at?: string
          value_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_movements_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolios: {
        Row: {
          average_balance: number | null
          average_balance_date: string | null
          cash_value: number | null
          created_at: string
          deposits: number | null
          gp_cash_value: number | null
          gp_total_value: number | null
          id: string
          initial_date: string | null
          initial_value: number | null
          last_updated: string | null
          name: string
          restricted_cash_value: number | null
          snapshot_date: string | null
          total_value: number | null
          user_id: string
        }
        Insert: {
          average_balance?: number | null
          average_balance_date?: string | null
          cash_value?: number | null
          created_at?: string
          deposits?: number | null
          gp_cash_value?: number | null
          gp_total_value?: number | null
          id?: string
          initial_date?: string | null
          initial_value?: number | null
          last_updated?: string | null
          name?: string
          restricted_cash_value?: number | null
          snapshot_date?: string | null
          total_value?: number | null
          user_id: string
        }
        Update: {
          average_balance?: number | null
          average_balance_date?: string | null
          cash_value?: number | null
          created_at?: string
          deposits?: number | null
          gp_cash_value?: number | null
          gp_total_value?: number | null
          id?: string
          initial_date?: string | null
          initial_value?: number | null
          last_updated?: string | null
          name?: string
          restricted_cash_value?: number | null
          snapshot_date?: string | null
          total_value?: number | null
          user_id?: string
        }
        Relationships: []
      }
      positions: {
        Row: {
          asset_type: string
          avg_cost: number | null
          created_at: string
          currency: string | null
          current_price: number | null
          description: string
          exchange_rate: number | null
          expiry_date: string | null
          id: string
          isin: string | null
          market_value: number | null
          option_type: string | null
          portfolio_id: string
          profit_loss: number | null
          profit_loss_pct: number | null
          quantity: number
          snapshot_market_value: number | null
          snapshot_price: number | null
          strike_price: number | null
          ticker: string | null
          underlying: string | null
          updated_at: string
          weight_pct: number | null
        }
        Insert: {
          asset_type: string
          avg_cost?: number | null
          created_at?: string
          currency?: string | null
          current_price?: number | null
          description: string
          exchange_rate?: number | null
          expiry_date?: string | null
          id?: string
          isin?: string | null
          market_value?: number | null
          option_type?: string | null
          portfolio_id: string
          profit_loss?: number | null
          profit_loss_pct?: number | null
          quantity: number
          snapshot_market_value?: number | null
          snapshot_price?: number | null
          strike_price?: number | null
          ticker?: string | null
          underlying?: string | null
          updated_at?: string
          weight_pct?: number | null
        }
        Update: {
          asset_type?: string
          avg_cost?: number | null
          created_at?: string
          currency?: string | null
          current_price?: number | null
          description?: string
          exchange_rate?: number | null
          expiry_date?: string | null
          id?: string
          isin?: string | null
          market_value?: number | null
          option_type?: string | null
          portfolio_id?: string
          profit_loss?: number | null
          profit_loss_pct?: number | null
          quantity?: number
          snapshot_market_value?: number | null
          snapshot_price?: number | null
          strike_price?: number | null
          ticker?: string | null
          underlying?: string | null
          updated_at?: string
          weight_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "positions_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      price_alerts: {
        Row: {
          context: string
          cooldown_minutes: number
          created_at: string
          delete_after_trigger: boolean
          direction: string
          enabled: boolean
          id: string
          last_triggered_at: string | null
          target_price: number
          ticker: string
          updated_at: string
          user_id: string
        }
        Insert: {
          context?: string
          cooldown_minutes?: number
          created_at?: string
          delete_after_trigger?: boolean
          direction: string
          enabled?: boolean
          id?: string
          last_triggered_at?: string | null
          target_price: number
          ticker: string
          updated_at?: string
          user_id: string
        }
        Update: {
          context?: string
          cooldown_minutes?: number
          created_at?: string
          delete_after_trigger?: boolean
          direction?: string
          enabled?: boolean
          id?: string
          last_triggered_at?: string | null
          target_price?: number
          ticker?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      price_update_logs: {
        Row: {
          completed_at: string | null
          error_message: string | null
          id: string
          positions_failed: number | null
          positions_updated: number | null
          source: string | null
          started_at: string
        }
        Insert: {
          completed_at?: string | null
          error_message?: string | null
          id?: string
          positions_failed?: number | null
          positions_updated?: number | null
          source?: string | null
          started_at?: string
        }
        Update: {
          completed_at?: string | null
          error_message?: string | null
          id?: string
          positions_failed?: number | null
          positions_updated?: number | null
          source?: string | null
          started_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          admin_contact_email: string | null
          admin_notify_email: boolean
          admin_notify_telegram: boolean
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          notify_email: boolean | null
          notify_telegram: boolean | null
          telegram_chat_id: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          admin_contact_email?: string | null
          admin_notify_email?: boolean
          admin_notify_telegram?: boolean
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          notify_email?: boolean | null
          notify_telegram?: boolean | null
          telegram_chat_id?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          admin_contact_email?: string | null
          admin_notify_email?: boolean
          admin_notify_telegram?: boolean
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          notify_email?: boolean | null
          notify_telegram?: boolean | null
          telegram_chat_id?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      put_roll_flags: {
        Row: {
          created_at: string
          id: string
          portfolio_id: string
          roll_up: boolean
          strategy_key: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          portfolio_id: string
          roll_up?: boolean
          strategy_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          portfolio_id?: string
          roll_up?: boolean
          strategy_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "put_roll_flags_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      stress_lab_roll_settings: {
        Row: {
          user_id: string
          enabled: boolean
          itm_min_time_pct: number
          itm_selected: string[]
          itm_strike_step_pct: number
          itm_trigger_pct: number
          trigger_pct: number
          max_months_forward: number
          strike_step_pct: number
          min_net_credit_pct: number
          max_rolls: number
          updated_at: string
        }
        Insert: {
          user_id: string
          enabled?: boolean
          itm_min_time_pct?: number
          itm_selected?: string[]
          itm_strike_step_pct?: number
          itm_trigger_pct?: number
          trigger_pct?: number
          max_months_forward?: number
          strike_step_pct?: number
          min_net_credit_pct?: number
          max_rolls?: number
          updated_at?: string
        }
        Update: {
          user_id?: string
          enabled?: boolean
          itm_min_time_pct?: number
          itm_selected?: string[]
          itm_strike_step_pct?: number
          itm_trigger_pct?: number
          trigger_pct?: number
          max_months_forward?: number
          strike_step_pct?: number
          min_net_credit_pct?: number
          max_rolls?: number
          updated_at?: string
        }
        Relationships: []
      }
      put_roll_targets: {
        Row: {
          created_at: string | null
          id: string
          portfolio_id: string
          strategy_key: string
          target: number
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          portfolio_id: string
          strategy_key: string
          target: number
          updated_at?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string | null
          id?: string
          portfolio_id?: string
          strategy_key?: string
          target?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "put_roll_targets_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_cost_basis: {
        Row: {
          basis_key: string
          created_at: string
          currency: string | null
          description: string | null
          id: string
          isin: string | null
          pmc: number
          portfolio_id: string
          quantity: number
          source: string
          updated_at: string
        }
        Insert: {
          basis_key: string
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          isin?: string | null
          pmc: number
          portfolio_id: string
          quantity?: number
          source?: string
          updated_at?: string
        }
        Update: {
          basis_key?: string
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          isin?: string | null
          pmc?: number
          portfolio_id?: string
          quantity?: number
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_cost_basis_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_alert_toggles: {
        Row: {
          created_at: string | null
          enabled: boolean
          id: string
          strategy_key: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          enabled?: boolean
          id?: string
          strategy_key: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          enabled?: boolean
          id?: string
          strategy_key?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      strategy_cache: {
        Row: {
          bought_call_strike: number | null
          bought_put_strike: number | null
          id: string
          is_range_strategy: boolean | null
          portfolio_id: string
          position_ids: string[]
          sold_call_expiry: string | null
          sold_call_strike: number | null
          sold_put_expiry: string | null
          sold_put_strike: number | null
          strategy_key: string
          strategy_type: string
          ticker: string | null
          underlying: string
          updated_at: string | null
        }
        Insert: {
          bought_call_strike?: number | null
          bought_put_strike?: number | null
          id?: string
          is_range_strategy?: boolean | null
          portfolio_id: string
          position_ids: string[]
          sold_call_expiry?: string | null
          sold_call_strike?: number | null
          sold_put_expiry?: string | null
          sold_put_strike?: number | null
          strategy_key: string
          strategy_type: string
          ticker?: string | null
          underlying: string
          updated_at?: string | null
        }
        Update: {
          bought_call_strike?: number | null
          bought_put_strike?: number | null
          id?: string
          is_range_strategy?: boolean | null
          portfolio_id?: string
          position_ids?: string[]
          sold_call_expiry?: string | null
          sold_call_strike?: number | null
          sold_put_expiry?: string | null
          sold_put_strike?: number | null
          strategy_key?: string
          strategy_type?: string
          ticker?: string | null
          underlying?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "strategy_cache_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_configurations: {
        Row: {
          config_locked: boolean
          created_at: string | null
          id: string
          is_synthetic: boolean
          linked_stock_id: string | null
          linked_stock_slot_ids: Json
          override_canceled_at: string | null
          portfolio_id: string
          position_signatures: Json
          sort_order: number
          strategy_type: string
          underlying: string
          updated_at: string | null
        }
        Insert: {
          config_locked?: boolean
          created_at?: string | null
          id?: string
          is_synthetic?: boolean
          linked_stock_id?: string | null
          linked_stock_slot_ids?: Json
          override_canceled_at?: string | null
          portfolio_id: string
          position_signatures?: Json
          sort_order?: number
          strategy_type: string
          underlying: string
          updated_at?: string | null
        }
        Update: {
          config_locked?: boolean
          created_at?: string | null
          id?: string
          is_synthetic?: boolean
          linked_stock_id?: string | null
          linked_stock_slot_ids?: Json
          override_canceled_at?: string | null
          portfolio_id?: string
          position_signatures?: Json
          sort_order?: number
          strategy_type?: string
          underlying?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "strategy_configurations_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_link_codes: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string | null
          expires_at?: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ticker_fundamentals: {
        Row: {
          beta: number | null
          beta_manual: boolean
          beta_source: string | null
          beta_updated_at: string | null
          currency: string | null
          name: string | null
          price: number | null
          risk_free: number | null
          rv: number | null
          rv_updated_at: string | null
          ticker: string
          updated_at: string
        }
        Insert: {
          beta?: number | null
          beta_manual?: boolean
          beta_source?: string | null
          beta_updated_at?: string | null
          currency?: string | null
          name?: string | null
          price?: number | null
          risk_free?: number | null
          rv?: number | null
          rv_updated_at?: string | null
          ticker: string
          updated_at?: string
        }
        Update: {
          beta?: number | null
          beta_manual?: boolean
          beta_source?: string | null
          beta_updated_at?: string | null
          currency?: string | null
          name?: string | null
          price?: number | null
          risk_free?: number | null
          rv?: number | null
          rv_updated_at?: string | null
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      underlying_mappings: {
        Row: {
          created_at: string | null
          id: string
          source: string | null
          ticker: string
          underlying: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          source?: string | null
          ticker: string
          underlying: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          source?: string | null
          ticker?: string
          underlying?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      underlying_price_history: {
        Row: {
          close_price: number
          created_at: string
          price_date: string
          requested_date: string
          source: string
          ticker: string
          updated_at: string
        }
        Insert: {
          close_price: number
          created_at?: string
          price_date: string
          requested_date: string
          source?: string
          ticker: string
          updated_at?: string
        }
        Update: {
          close_price?: number
          created_at?: string
          price_date?: string
          requested_date?: string
          source?: string
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      underlying_prices: {
        Row: {
          created_at: string
          currency: string
          id: string
          price: number
          ticker: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          price: number
          ticker: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          price?: number
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_historical_snapshot: {
        Args: { p_history_id: string; p_portfolio_id: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      replace_derivative_strategy_history: {
        Args: {
          p_portfolio_id: string
          p_rows: Json
          p_snapshot_count: number
          p_source_updated_at: string | null
        }
        Returns: number
      }
      restore_latest_portfolio_snapshot: {
        Args: { p_portfolio_id: string }
        Returns: string
      }
      verify_cron_secret: { Args: { p_secret: string }; Returns: boolean }
    }
    Enums: {
      alert_severity: "info" | "warning" | "critical"
      alert_state_status: "safe" | "alerted"
      alert_type:
        | "distance_iron_condor_call"
        | "distance_iron_condor_put"
        | "distance_double_diagonal_call"
        | "distance_double_diagonal_put"
        | "distance_alternative_dd_call"
        | "distance_alternative_dd_put"
        | "distance_covered_call"
        | "distance_naked_put"
        | "action_naked_put_itm"
        | "action_covered_call_itm"
        | "action_dd_ic_oor"
        | "action_strategy_oob"
        | "action_leap_gain_20"
        | "action_leap_gain_30"
        | "action_leap_gain_40"
        | "action_leap_gain_50"
        | "price_alert_above"
        | "price_alert_below"
        | "action_put_roll_up_otm"
        | "distance_put_roll_up"
        | "action_call_buyback_gain"
        | "action_call_buyback_loss"
      app_role: "admin" | "user"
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
      alert_severity: ["info", "warning", "critical"],
      alert_state_status: ["safe", "alerted"],
      alert_type: [
        "distance_iron_condor_call",
        "distance_iron_condor_put",
        "distance_double_diagonal_call",
        "distance_double_diagonal_put",
        "distance_alternative_dd_call",
        "distance_alternative_dd_put",
        "distance_covered_call",
        "distance_naked_put",
        "action_naked_put_itm",
        "action_covered_call_itm",
        "action_dd_ic_oor",
        "action_strategy_oob",
        "action_leap_gain_20",
        "action_leap_gain_30",
        "action_leap_gain_40",
        "action_leap_gain_50",
        "price_alert_above",
        "price_alert_below",
        "action_put_roll_up_otm",
        "distance_put_roll_up",
        "action_call_buyback_gain",
        "action_call_buyback_loss",
      ],
      app_role: ["admin", "user"],
    },
  },
} as const
