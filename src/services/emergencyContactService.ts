import { supabase } from '../lib/supabase';
import type { DbEmergencyContact } from '../types';

const CONTACT_COLUMNS = 'id, trip_id, name, phone, relation';

export async function fetchEmergencyContacts(
  tripId: string
): Promise<DbEmergencyContact[]> {
  const { data, error } = await supabase
    .from('emergency_contacts')
    .select(CONTACT_COLUMNS)
    .eq('trip_id', tripId);

  if (error) {
    throw new Error(`讀取緊急聯絡人失敗：${error.message}`);
  }

  return (data ?? []) as DbEmergencyContact[];
}

export async function addEmergencyContact(input: {
  tripId: string;
  name: string;
  phone: string;
  relation?: string;
}): Promise<DbEmergencyContact> {
  const { data, error } = await supabase
    .from('emergency_contacts')
    .insert({
      trip_id: input.tripId,
      name: input.name.trim(),
      phone: input.phone.trim(),
      relation: input.relation?.trim() || null,
    })
    .select(CONTACT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`新增緊急聯絡人失敗：${error.message}`);
  }

  return data as DbEmergencyContact;
}

export async function deleteEmergencyContact(contactId: string): Promise<void> {
  const { error } = await supabase
    .from('emergency_contacts')
    .delete()
    .eq('id', contactId);

  if (error) {
    throw new Error(`刪除緊急聯絡人失敗：${error.message}`);
  }
}
