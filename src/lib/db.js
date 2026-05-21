// ============================================================
// All Supabase data access in one place
// ============================================================
import { supabase } from './supabase'

function genCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const D = '0123456789'
  return L[Math.floor(Math.random() * L.length)]
       + L[Math.floor(Math.random() * L.length)]
       + D[Math.floor(Math.random() * D.length)]
       + D[Math.floor(Math.random() * D.length)]
       + D[Math.floor(Math.random() * D.length)]
}

export function calcGrams(cl, pct) {
  return parseFloat(((cl / 100) * (pct / 100) * 1000 * 0.789).toFixed(2))
}

// --- Rooms ---
export async function createRoom(roomName, adminId) {
  let code, attempts = 0
  while (attempts < 10) {
    code = genCode()
    const { data } = await supabase.from('rooms').select('id').eq('code', code).maybeSingle()
    if (!data) break
    attempts++
  }
  const { data, error } = await supabase
    .from('rooms')
    .insert({ code, name: roomName, admin_id: adminId })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getRoom(code) {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code.toUpperCase())
    .maybeSingle()
  if (error) throw error
  return data
}

export async function closeRoom(roomId) {
  const { error } = await supabase
    .from('rooms')
    .update({ closed: true, closed_at: new Date().toISOString() })
    .eq('id', roomId)
  if (error) throw error
}

// --- Players ---
export async function createPlayer(roomId, name) {
  const { data, error } = await supabase
    .from('players')
    .insert({ room_id: roomId, name })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getPlayers(roomId) {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('room_id', roomId)
    .order('joined_at')
  if (error) throw error
  return data
}

// --- Drinks ---
export async function addDrink(roomId, playerId, { name, icon, cl, pct }) {
  const grams = calcGrams(cl, pct)
  const { data, error } = await supabase
    .from('drinks')
    .insert({ room_id: roomId, player_id: playerId, name, icon, cl, pct, grams })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteDrink(drinkId) {
  const { error } = await supabase.from('drinks').delete().eq('id', drinkId)
  if (error) throw error
}

export async function getDrinks(roomId) {
  const { data, error } = await supabase
    .from('drinks')
    .select('*')
    .eq('room_id', roomId)
    .order('logged_at')
  if (error) throw error
  return data
}

// --- Custom drinks ---
export async function getCustomDrinks(roomId) {
  const { data, error } = await supabase
    .from('custom_drinks')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at')
  if (error) throw error
  return data
}

export async function addCustomDrink(roomId, name, pct) {
  const { data, error } = await supabase
    .from('custom_drinks')
    .insert({ room_id: roomId, name, pct })
    .select()
    .single()
  if (error) throw error
  return data
}

// --- Messages ---
export async function getMessages(roomId) {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at')
  if (error) throw error
  return data
}

export async function sendMessage(roomId, playerId, playerName, content) {
  const { data, error } = await supabase
    .from('messages')
    .insert({ room_id: roomId, player_id: playerId, player_name: playerName, content })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateReactions(messageId, reactions) {
  const { error } = await supabase
    .from('messages')
    .update({ reactions })
    .eq('id', messageId)
  if (error) throw error
}

// --- Cleanup: delete rooms closed >48h ---
export async function cleanupExpiredRooms() {
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
  await supabase.from('rooms').delete().lt('closed_at', cutoff).eq('closed', true)
}
