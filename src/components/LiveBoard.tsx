'use client'

import { createClient } from '@/lib/supabase/client'
import { formatPeso } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Share = {
  id: string
  user_id: string
  amount: number
  status: 'unpaid' | 'paid'
  display_name: string
  avatar_url: string | null
}

type Expense = { id: string; title: string; totalAmount: number }

export function LiveBoard({
  expense,
  groupId,
  currentUserId,
  initialShares,
}: {
  expense: Expense
  groupId: string
  currentUserId: string
  initialShares: Share[]
}) {
  const router = useRouter()
  const [shares, setShares] = useState<Share[]>(initialShares)
  const [marking, setMarking] = useState(false)
  const [toast, setToast] = useState('')

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel(`group:${groupId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'expense_shares',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const updated = payload.new as { id: string; status: string; paid_at: string }
          setShares((prev) =>
            prev.map((s) =>
              s.id === updated.id
                ? { ...s, status: updated.status as 'unpaid' | 'paid' }
                : s
            )
          )
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [groupId])

  async function markPaid(shareId: string) {
    setMarking(true)
    const supabase = createClient()

    // Optimistic update
    setShares((prev) =>
      prev.map((s) => (s.id === shareId ? { ...s, status: 'paid' } : s))
    )

    const { error } = await supabase
      .from('expense_shares')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .eq('id', shareId)
      .eq('user_id', currentUserId)

    if (error) {
      // Revert optimistic update
      setShares((prev) =>
        prev.map((s) => (s.id === shareId ? { ...s, status: 'unpaid' } : s))
      )
      showToast('You can only mark your own share paid.')
    }

    setMarking(false)
  }

  const paidCount = shares.filter((s) => s.status === 'paid').length
  const allPaid = paidCount === shares.length

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-600 to-green-700 flex flex-col">
      {/* Header */}
      <header className="px-4 pt-safe pt-6 pb-4 flex items-center gap-3">
        <button
          onClick={() => router.push(`/groups/${groupId}`)}
          className="text-green-100 hover:text-white text-xl leading-none"
        >
          ‹
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-white font-bold text-xl truncate">{expense.title}</h1>
          <p className="text-green-200 text-sm">{formatPeso(expense.totalAmount)} total</p>
        </div>
      </header>

      {/* Progress indicator */}
      <div className="px-4 pb-4">
        <div className="flex items-center justify-between text-green-100 text-sm mb-2">
          <span>{paidCount} of {shares.length} paid</span>
          {allPaid && <span className="font-semibold text-white">All settled! 🎉</span>}
        </div>
        <div className="h-2 rounded-full bg-green-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${shares.length ? (paidCount / shares.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Cards */}
      <div className="flex-1 bg-gray-50 rounded-t-3xl px-4 pt-6 pb-8 space-y-3">
        {shares.map((share) => {
          const isMe = share.user_id === currentUserId
          const isPaid = share.status === 'paid'

          return (
            <div
              key={share.id}
              className={`rounded-2xl border px-5 py-4 flex items-center justify-between transition-all duration-300 ${
                isPaid
                  ? 'bg-green-50 border-green-200'
                  : 'bg-white border-gray-100 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3">
                {share.avatar_url ? (
                  <img src={share.avatar_url} alt="" className="h-10 w-10 rounded-full" />
                ) : (
                  <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold">
                    {share.display_name[0]}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-gray-800">
                    {share.display_name}{isMe ? ' (you)' : ''}
                  </p>
                  <p className="text-sm text-gray-500">{formatPeso(share.amount)}</p>
                </div>
              </div>

              <div>
                {isPaid ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">
                    ✓ Paid
                  </span>
                ) : isMe ? (
                  <button
                    onClick={() => markPaid(share.id)}
                    disabled={marking}
                    className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 active:scale-95 transition disabled:opacity-50"
                  >
                    Mark Paid
                  </button>
                ) : (
                  <span className="text-sm text-gray-400">Pending</span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-xl bg-gray-800 px-5 py-3 text-sm text-white shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  )
}
