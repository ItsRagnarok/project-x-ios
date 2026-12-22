import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { AppState, Platform } from 'react-native'

// Valori PUBLICE (sunt și în codul site-ului). Cheia secretă nu ajunge niciodată în aplicație.
// Se pot schimba la nevoie cu EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://gzqxlyglmreonipiecjn.supabase.co'
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_7DH4xwur9CdJXufESZ5u_w_SxHNT2xg'

export const supabase = createClient(url, key, {
  auth: {
    // pe web (doar pentru verificări) sesiunea stă în browser; pe telefon în AsyncStorage
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    // logarea se face DOAR cu codul din mail
    detectSessionInUrl: false,
  },
})

// Pe telefon, token-ul se reîmprospătează doar cât aplicația e deschisă.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh()
    else supabase.auth.stopAutoRefresh()
  })
}
