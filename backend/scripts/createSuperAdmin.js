/**
 * Secure Initial Super Admin Provisioning Script
 *
 * Usage (from backend/):
 *   npm run create-super-admin
 *
 * Reads ONLY from backend environment variables:
 *   SUPER_ADMIN_EMAIL
 *   SUPER_ADMIN_USERNAME
 *   SUPER_ADMIN_PASSWORD
 *
 * Safety guarantees:
 * - Never prints passwords or sensitive values.
 * - Safe to run repeatedly (idempotent; prevents duplicate super_admin accounts).
 * - Never exposed via any public HTTP route.
 */
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { ROLES } from '../config/permissions.js';

dotenv.config();

const BCRYPT_ROUNDS = 12;

function validateProvisioningEnv() {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const username = (process.env.SUPER_ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';

  const errors = [];
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    errors.push('SUPER_ADMIN_EMAIL must be a valid email address.');
  }
  if (!username || !/^[a-z0-9_]{3,24}$/.test(username)) {
    errors.push('SUPER_ADMIN_USERNAME must be 3-24 chars (lowercase letters, numbers, underscores).');
  }
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.push('SUPER_ADMIN_PASSWORD must be at least 12 characters with letters and numbers.');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid provisioning configuration:\n - ${errors.join('\n - ')}`);
  }

  return { email, username, password };
}

async function provisionSuperAdmin() {
  const { email, username, password } = validateProvisioningEnv();

  await connectDB();

  try {
    const existingSuperAdmin = await User.findOne({ role: ROLES.SUPER_ADMIN })
      .select('_id email username')
      .lean();

    if (existingSuperAdmin) {
      console.log(
        `[Provision] A super_admin account already exists (@${existingSuperAdmin.username}). No duplicate created.`
      );
      return;
    }

    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
    });

    if (existingUser) {
      console.log(
        `[Provision] Account @${existingUser.username} already exists with role "${existingUser.role}". Refusing to overwrite credentials via provisioning script.`
      );
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const created = await User.create({
      email,
      username,
      displayName: 'Platform Super Admin',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      accountStatus: 'active',
      mfaEnabled: false,
    });

    await AuditLog.create({
      actor: created._id,
      actorRole: ROLES.SUPER_ADMIN,
      action: 'super_admin_provisioned',
      targetResource: 'User',
      targetResourceId: String(created._id),
      status: 'success',
      reason: 'Initial super_admin account provisioned via backend CLI script.',
      metadata: { username: created.username },
    });

    console.log(`[Provision] Initial super_admin account created successfully (@${created.username}).`);
    console.log('[Provision] Next step: Sign in at /admin/login and enable MFA in Settings.');
  } finally {
    await disconnectDB();
  }
}

provisionSuperAdmin().catch((err) => {
  console.error('[Provision Failed]', err.message);
  process.exit(1);
});
