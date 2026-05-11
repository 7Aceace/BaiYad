import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { formatPeso } from '@/lib/utils'
import { LiveBoard } from '@/components/LiveBoard'

export default async function LiveBoardPage({
  params,
}: {
  params: Promise<{ id: string; eid: string }>
}) {
  const { id: groupId, eid: expenseId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const [{ data: expense }, { data: shares }, { data: members }] = await Promise.all([
    supabase
      .from('expenses')
      .select('id, title, total_amount, paid_by, group_id')
      .eq('id', expenseId)
      .single(),
    supabase
      .from('expense_shares')
      .select('id, user_id, amount, status')
      .eq('expense_id', expenseId),
    supabase
      .from('group_members')
      .select('user_id, display_name, avatar_url')
      .eq('group_id', groupId),
  ])

  if (!expense || expense.group_id !== groupId) redirect(`/groups/${groupId}`)

  const memberMap = Object.fromEntries((members ?? []).map((m) => [m.user_id, m]))

  const initialShares = (shares ?? []).map((s) => ({
    ...s,
    display_name: memberMap[s.user_id]?.display_name ?? 'Unknown',
    avatar_url: memberMap[s.user_id]?.avatar_url ?? null,
  }))

  return (
    <LiveBoard
      expense={{ id: expense.id, title: expense.title, totalAmount: Number(expense.total_amount) }}
      groupId={groupId}
      currentUserId={user.id}
      initialShares={initialShares}
    />
  )
}
