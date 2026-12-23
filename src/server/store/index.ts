import "server-only";
import { assertLocalAllowed, supabaseConfig } from "../config";
import { localStore } from "./local";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

export type { StoredRecording } from "./types";

let store: Store | undefined;

export function getStore(): Store {
  if (store) return store;
  if (supabaseConfig) store = createSupabaseStore(supabaseConfig);
  else {
    assertLocalAllowed("Supabase");
    store = localStore;
  }
  return store;
}
