'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { nanoid } from 'nanoid'

export default function NewGroupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    setError('')

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/'); return }

    const invite_code = nanoid(8)

    const { data: group, error: groupErr } = await supabase
      .from('groups')
      .insert({ name: name.trim(), created_by: user.id, invite_code })
      .select('id')
      .single()

    if (groupErr || !group) {
      setError('Could not create group. Please try again.')
      setLoading(false)
      return
    }

    // Add creator as first member
    await supabase.from('group_members').insert({
      group_id: group.id,
      user_id: user.id,
      display_name: user.user_metadata?.full_name ?? user.email ?? 'You',
      avatar_url: user.user_metadata?.avatar_url ?? null,
    })

    router.push(`/groups/${group.id}`)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-500 hover:text-gray-700">
          ‹ Back
        </button>
        <h1 className="font-semibold text-gray-800">New Group</h1>
      </header>

      <main className="max-w-lg mx-auto w-full px-4 py-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Group name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Barkada 2026"
              maxLength={60}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-800 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-200"
              autoFocus
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full rounded-xl bg-green-600 py-4 font-semibold text-white hover:bg-green-700 disabled:opacity-50 active:scale-95 transition"
          >
            {loading ? 'Creating…' : 'Create Group'}
          </button>
        </form>
      </main>
    </div>
  )
}
