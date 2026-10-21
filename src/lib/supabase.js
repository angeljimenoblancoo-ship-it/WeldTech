import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);
export function safeExternalUrl(value) {
  try {
    const parsed = new URL(value);
    return ['https:', 'http:'].includes(parsed.protocol) ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null;

/**
 * Minimal PostgREST client using the browser fetch API. Only the public key
 * belongs here; row-level security remains the authorization boundary.
 */
export async function selectPublicRows(table, query = {}) {
  if (!isSupabaseConfigured) {
    throw new Error('Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY.');
  }

  const url = new URL(`${supabaseUrl}/rest/v1/${table}`);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${supabasePublishableKey}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase respondió ${response.status}: ${detail.slice(0, 240)}`);
  }

  return response.json();
}

export async function checkSupabaseConnection() {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { error } = await supabase.from('weld_processes').select('id').eq('active', true).limit(1);
  if (error) throw error;
  return true;
}

export async function loadWeldCatalogs() {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const tables = ['weld_processes', 'weld_materials', 'weld_consumables', 'weld_positions', 'weld_joint_types'];
  const results = await Promise.all(tables.map(table => {
    const sortColumn = table === 'weld_consumables' ? 'classification' : 'name';
    return supabase.from(table).select('*').eq('active', true).order(sortColumn);
  }));
  const failed = results.find(result => result.error);
  if (failed) throw failed.error;
  return Object.fromEntries(tables.map((table, index) => [table, results[index].data ?? []]));
}

export async function findRecommendations({ processId, materialId, consumableId, positionId, jointTypeId, thicknessMm }) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const query = status => supabase.from('weld_recommendations')
    .select('*, sources:weld_recommendation_sources(source:weld_sources(title,publisher,edition,url,document_reference))')
    .eq('status', status).eq('process_id', processId).eq('material_id', materialId)
    .eq('consumable_id', consumableId).eq('position_id', positionId).eq('joint_type_id', jointTypeId)
    .lte('thickness_min_mm', thicknessMm).gte('thickness_max_mm', thicknessMm)
    .order('updated_at', { ascending: false }).limit(1).maybeSingle();
  const verified = await query('verified');
  if (verified.error) throw verified.error;
  if (verified.data) return verified.data;
  const project = await query('project_reference');
  if (project.error) throw project.error;
  return project.data;
}

export async function findConsumableSpecification(consumableId) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase.from('weld_consumable_specs')
    .select('*, source:weld_sources(title,publisher,edition,url,document_reference)')
    .eq('status', 'verified').eq('consumable_id', consumableId)
    .order('verified_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}
