import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function JoinPage({
  params,
}: {
  params: Promise<{ invite_code: string }>
}) {
  const { invite_code } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/?next=/join/${invite_code}`)
  }

  // Look up the group
  const { data: group } = await supabase
    .from('groups')
    .select('id, name')
    .eq('invite_code', invite_code)
    .single()

  if (!group) {
    redirect('/groups?error=invalid_invite')
  }

  // Check if already a member
  const { data: existing } = await supabase
    .from('group_members')
    .select('id')
    .eq('group_id', group.id)
    .eq('user_id', user.id)
    .single()

  if (!existing) {
    // Enforce 20-member cap
    const { count } = await supabase
      .from('group_members')
      .select('id', { count: 'exact', head: true })
      .eq('group_id', group.id)

    if ((count ?? 0) >= 20) {
      redirect(`/groups?error=group_full`)
    }

    await supabase.from('group_members').insert({
      group_id: group.id,
      user_id: user.id,
      display_name: user.user_metadata?.full_name ?? user.email ?? 'Guest',
      avatar_url: user.user_metadata?.avatar_url ?? null,
    })
  }

  redirect(`/groups/${group.id}`)
}
