import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerUser } from '@/lib/server-auth';
import SignOutButton from '@/components/SignOutButton';

export default async function InventoryLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerUser();
  if (!user) redirect('/login?redirectTo=/inventory');

  return (
    <>
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/inventory" className="text-xl font-bold text-sage-700">
            Kitchen Land
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/inventory" className="text-sage-700 font-medium">
              Inventory
            </Link>
            <Link href="/recipes" className="text-gray-600 hover:text-sage-700">
              Recipes
            </Link>
            <Link href="/meal-plan" className="text-gray-600 hover:text-sage-700">
              Meal Plan
            </Link>
            <Link href="/shopping-list" className="text-gray-600 hover:text-sage-700">
              Shopping
            </Link>
            {user && (
              <>
                <span className="text-gray-300" aria-hidden="true">|</span>
                <span className="text-gray-500 hidden sm:inline" title={user.email ?? undefined}>
                  {user.email}
                </span>
                <SignOutButton />
              </>
            )}
          </div>
        </div>
      </nav>
      <main className="max-w-3xl mx-auto px-4 py-8">
        {children}
      </main>
    </>
  );
}
