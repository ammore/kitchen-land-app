import { betterAuth } from 'better-auth';
import bcrypt from 'bcryptjs';
import { getPool } from './db';

const trustedOrigins = [
  'http://localhost:3000',
  'http://app.localhost:3000',
  'https://app.kitchen.land',
  'https://kitchen.land',
];

if (process.env.BETTER_AUTH_URL && !trustedOrigins.includes(process.env.BETTER_AUTH_URL)) {
  trustedOrigins.push(process.env.BETTER_AUTH_URL);
}

export const auth = betterAuth({
  database: getPool(),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    password: {
      // Standard bcrypt so passwords migrated from Supabase auth.users keep working seamlessly.
      hash: async (password) => bcrypt.hash(password, 10),
      verify: async ({ hash, password }) => bcrypt.compare(password, hash),
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            await getPool().query(
              `insert into public.profiles (user_id, display_name)
               values ($1, $2)
               on conflict (user_id) do nothing`,
              [user.id, user.name || null]
            );
          } catch (err) {
            console.error('Failed to auto-create profile row:', err);
          }
        },
      },
    },
  },
});
