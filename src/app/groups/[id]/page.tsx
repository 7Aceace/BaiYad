import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { formatPeso } from '@/lib/utils'
import { CopyButton } from '@/components/CopyButton'

export default async function GroupDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  // Verify membership
  const { data: membership } = await supabase
    .from('group_members')
    .select('id')
    .eq('group_id', id)
    .eq('user_id', user.id)
    .single()

  if (!membership) redirect('/groups')

  const [{ data: group }, { data: members }, { data: expenses }, { data: unpaidShares }] =
    await Promise.all([
      supabase.from('groups').select('id, name, invite_code').eq('id', id).single(),
      supabase.from('group_members').select('user_id, display_name, avatar_url').eq('group_id', id),
      supabase
        .from('expenses')
        .select('id, title, total_amount, paid_by, created_at')
        .eq('group_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('expense_shares')
        .select('user_id, amount')
        .eq('group_id', id)
        .eq('status', 'unpaid'),
    ])

  if (!group) redirect('/groups')

  // Running balance: total unpaid per member
  const balanceMap: Record<string, number> = {}
  for (const share of unpaidShares ?? []) {
    balanceMap[share.user_id] = (balanceMap[share.user_id] ?? 0) + Number(share.amount)
  }

  const memberMap = Object.fromEntries((members ?? []).map((m) => [m.user_id, m]))
  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/join/${group.invite_code}`

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <Link href="/groups" className="text-gray-500 hover:text-gray-700">‹</Link>
        <h1 className="font-semibold text-gray-800 flex-1 truncate">{group.name}</h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-6">

        {/* Running balances */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400 mb-3">Balances</h2>
          <ul className="space-y-2">
            {(members ?? []).map((m) => {
              const owed = balanceMap[m.user_id] ?? 0
              const isMe = m.user_id === user.id
              return (
                <li
                  key={m.user_id}
                  className="flex items-center justify-between rounded-xl bg-white border border-gray-100 px-4 py-3 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    {m.avatar_url ? (
                      <img src={m.avatar_url} alt="" className="h-8 w-8 rounded-full" />
                    ) : (
                      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-sm font-bold">
                        {m.display_name[0]}
                      </div>
                    )}
                    <span className="font-medium text-gray-800">
                      {m.display_name}{isMe ? ' (you)' : ''}
                    </span>
                  </div>
                  <span className={`font-semibold ${owed > 0 ? 'text-red-500' : 'text-green-600'}`}>
                    {owed > 0 ? formatPeso(owed) : '✓ Settled'}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        {/* Add Expense CTA */}
        <Link
          href={`/groups/${id}/expenses/new`}
          className="flex w-full items-center justify-center rounded-xl bg-green-600 py-4 font-semibold text-white hover:bg-green-700 active:scale-95 transition shadow"
        >
          + Add Expense
        </Link>

        {/* Invite link */}
        <section className="rounded-xl bg-white border border-gray-100 px-4 py-4 shadow-sm space-y-1">
          <p className="text-sm font-medium text-gray-700">Invite link</p>
          <p className="text-xs text-gray-400 break-all">{inviteUrl}</p>
          <CopyButton text={inviteUrl} />
        </section>


        {/* Expense list */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400 mb-3">Expenses</h2>
          {(expenses ?? []).length === 0 ? (
            <p className="text-center text-gray-400 py-6">No expenses yet.</p>
          ) : (
            <ul className="space-y-2">
              {(expenses ?? []).map((exp) => (
                <li key={exp.id}>
                  <Link
                    href={`/groups/${id}/expenses/${exp.id}`}
                    className="flex items-center justify-between rounded-xl bg-white border border-gray-100 px-4 py-4 shadow-sm hover:shadow-md transition"
                  >
                    <div>
                      <p className="font-medium text-gray-800">{exp.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Paid by {memberMap[exp.paid_by]?.display_name ?? 'Unknown'}
                      </p>
                    </div>
                    <span className="font-semibold text-gray-700">{formatPeso(Number(exp.total_amount))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

