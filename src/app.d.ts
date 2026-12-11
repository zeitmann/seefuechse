import type { SupabaseClient, Session, User } from '@supabase/supabase-js';

declare global {
	/** Version aus package.json, eingesetzt per Vite `define` (vite.config.js). */
	const __APP_VERSION__: string;

	namespace App {
		interface Locals {
			supabase: SupabaseClient;
			safeGetSession: () => Promise<{ session: Session | null; user: User | null }>;
		}
		interface PageData {
			session: Session | null;
			user: User | null;
			mitgliedStatus: 'ausstehend' | 'aktiv' | 'abgelehnt' | null;
		}
	}
}

export {};
