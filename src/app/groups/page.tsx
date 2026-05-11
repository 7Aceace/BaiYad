import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { formatPeso } from '@/lib/utils'

export default async function GroupsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: memberships } = await supabase
    .from('group_members')
    .select('group_id, groups(id, name, created_at)')
    .eq('user_id', user.id)
    .order('joined_at', { ascending: false })

  const groups = memberships?.map((m) => m.groups).filter(Boolean) ?? []

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 bg-white border-b border-gray-100 px-4 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-green-700">BaiYad</h1>
        <form action="/auth/signout" method="post">
          <button className="text-sm text-gray-500 hover:text-gray-700">Sign out</button>
        </form>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-800">Your Groups</h2>
          <Link
            href="/groups/new"
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 active:scale-95 transition"
          >
            + New Group
          </Link>
        </div>

        {groups.length === 0 ? (
          <div className="rounded-xl bg-white border border-gray-100 p-8 text-center text-gray-500 shadow-sm">
            <p className="text-4xl mb-3">🧾</p>
            <p className="font-medium">No groups yet</p>
            <p className="text-sm mt-1">Create one and invite your barkada.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {groups.map((group: any) => (
              <li key={group.id}>
                <Link
                  href={`/groups/${group.id}`}
                  className="flex items-center justify-between rounded-xl bg-white border border-gray-100 px-5 py-4 shadow-sm hover:shadow-md transition"
                >
                  <span className="font-medium text-gray-800">{group.name}</span>
                  <span className="text-gray-400 text-lg">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
