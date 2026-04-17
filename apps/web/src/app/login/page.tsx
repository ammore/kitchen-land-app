import { Suspense } from 'react';
import Link from 'next/link';
import LoginForm from './LoginForm';

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-sage-50">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="text-2xl font-bold text-sage-700">
            Kitchen Land
          </Link>
          <h1 className="text-2xl font-semibold text-sage-800 mt-6">Welcome back</h1>
          <p className="text-sm text-gray-500 mt-1">Log in to manage your kitchen</p>
        </div>

        <Suspense fallback={<div className="bg-white rounded-xl border border-gray-200 p-6 h-64" />}>
          <LoginForm />
        </Suspense>

        <p className="text-center text-sm text-gray-500">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="text-sage-700 font-medium hover:text-sage-800">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
