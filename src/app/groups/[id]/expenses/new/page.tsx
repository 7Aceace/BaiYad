'use client'

import { createClient } from '@/lib/supabase/client'
import { splitEqually } from '@/lib/utils'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

type Member = { user_id: string; display_name: string }

export default function NewExpensePage() {
  const { id: groupId } = useParams<{ id: string }>()
  const router = useRouter()

  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [currentUserId, setCurrentUserId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/'); return }
      setCurrentUserId(user.id)

      const { data } = await supabase
        .from('group_members')
        .select('user_id, display_name')
        .eq('group_id', groupId)

      const list = data ?? []
      setMembers(list)
      setSelected(new Set(list.map((m) => m.user_id)))
    }
    load()
  }, [groupId, router])

  function toggleMember(uid: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) next.delete(uid)
      else next.add(uid)
      return next
    })
  }

  const total = parseFloat(amount) || 0
  const participants = members.filter((m) => selected.has(m.user_id))
  const payerIndex = participants.findIndex((m) => m.user_id === currentUserId)
  const shares = participants.length > 0 ? splitEqually(Math.round(total), participants.length) : []

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || total <= 0 || participants.length === 0) return
    setLoading(true)
    setError('')

    const supabase = createClient()

    const { data: expense, error: expErr } = await supabase
      .from('expenses')
      .insert({
        group_id: groupId,
        title: title.trim(),
        total_amount: total,
        paid_by: currentUserId,
      })
      .select('id')
      .single()

    if (expErr || !expense) {
      setError('Could not create expense.')
      setLoading(false)
      return
    }

    // Assign shares — payer index gets the remainder peso (splitEqually index 0)
    const payerFirst = payerIndex >= 0
      ? [participants[payerIndex], ...participants.filter((_, i) => i !== payerIndex)]
      : participants

    const shareRows = payerFirst.map((m, i) => ({
      expense_id: expense.id,
      group_id: groupId,
      user_id: m.user_id,
      amount: shares[i],
      status: 'unpaid',
    }))

    const { error: sharesErr } = await supabase.from('expense_shares').insert(shareRows)
    if (sharesErr) {
      setError('Could not save shares.')
      setLoading(false)
      return
    }

    router.push(`/groups/${groupId}/expenses/${expense.id}`)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-500 hover:text-gray-700">‹ Back</button>
        <h1 className="font-semibold text-gray-800">Add Expense</h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">What was it for?</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Dinner at Jollibee"
              maxLength={80}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-800 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-200"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Total amount (₱)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₱</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                min="1"
                step="1"
                className="w-full rounded-xl border border-gray-200 bg-white pl-8 pr-4 py-3 text-gray-800 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Split between</label>
            <ul className="space-y-2">
              {members.map((m, idx) => {
                const isSelected = selected.has(m.user_id)
                const pIdx = participants.findIndex((p) => p.user_id === m.user_id)
                const share = isSelected && pIdx >= 0 ? shares[pIdx] : null
                return (
                  <li
                    key={m.user_id}
                    onClick={() => toggleMember(m.user_id)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 cursor-pointer transition ${
                      isSelected
                        ? 'border-green-400 bg-green-50'
                        : 'border-gray-200 bg-white'
                    }`}
                  >
                    <span className="font-medium text-gray-800">
                      {m.display_name}
                      {m.user_id === currentUserId ? ' (you)' : ''}
                    </span>
                    {share != null && total > 0 && (
                      <span className="text-sm text-green-700 font-semibold">₱{share}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={loading || !title.trim() || total <= 0 || participants.length === 0}
            className="w-full rounded-xl bg-green-600 py-4 font-semibold text-white hover:bg-green-700 disabled:opacity-50 active:scale-95 transition"
          >
            {loading ? 'Saving…' : 'Add Expense'}
          </button>
        </form>
      </main>
    </div>
  )
}
