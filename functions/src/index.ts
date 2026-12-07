import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

initializeApp();
const db = getFirestore();

const RESERVED = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'explore',
  'lobby',
  'login',
  'overview',
  'room',
  'settings',
  'snapshots',
]);

function assertCreatorAuth(
  auth: { uid: string; token?: { firebase?: { sign_in_provider?: string } } } | undefined
) {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sign in before claiming or publishing.');
  }
  if (auth.token?.firebase?.sign_in_provider === 'anonymous') {
    throw new HttpsError('permission-denied', 'Anonymous sessions can draft only, never publish.');
  }
  return auth.uid;
}

export const claimUsername = onCall({ enforceAppCheck: true }, async (req) => {
  const uid = assertCreatorAuth(req.auth);
  const raw = String(req.data?.username || '')
    .trim()
    .toLowerCase();
  if (
    !/^[a-z0-9](?:[a-z0-9-]{1,22}[a-z0-9])$/.test(raw) ||
    raw.includes('--') ||
    RESERVED.has(raw)
  ) {
    throw new HttpsError('invalid-argument', 'Username is invalid or reserved.');
  }

  await db.runTransaction(async (tx) => {
    const ref = db.doc(`usernames/${raw}`);
    const existing = await tx.get(ref);
    if (existing.exists && existing.data()?.uid !== uid) {
      throw new HttpsError('already-exists', 'Username is already claimed.');
    }
    tx.set(ref, { uid, updatedAt: Date.now() }, { merge: true });
    tx.set(db.doc(`homes/${uid}`), { username: raw, updatedAt: Date.now() }, { merge: true });
  });

  return { ok: true, username: raw };
});

export const publishHome = onCall({ enforceAppCheck: true }, async (req) => {
  const uid = assertCreatorAuth(req.auth);
  const snap = req.data?.snapshot;
  if (!snap || typeof snap.username !== 'string') {
    throw new HttpsError('invalid-argument', 'Missing sanitized snapshot payload.');
  }

  const userDoc = await db.doc(`usernames/${snap.username}`).get();
  if (!userDoc.exists || userDoc.data()?.uid !== uid) {
    throw new HttpsError('permission-denied', 'You must claim this username before publishing.');
  }

  // Strip sample items defensively server-side
  const cleanItems: Record<string, unknown> = {};
  for (const [id, item] of Object.entries<any>(snap.items || {})) {
    if (item && item.sample !== true && item.status === 'ready') {
      cleanItems[id] = item;
    }
  }
  const cleanPlacements = (snap.placements || []).filter((p: any) => Boolean(cleanItems[p.itemId]));
  const verifiedSnap = {
    ...snap,
    items: cleanItems,
    placements: cleanPlacements,
    publishedAt: Date.now(),
  };

  await db
    .doc(`homes/${uid}`)
    .set(
      { publishedSnapshot: verifiedSnap, publishedAt: verifiedSnap.publishedAt },
      { merge: true }
    );
  const bucket = getStorage().bucket();
  await bucket.file(`snapshots/${snap.username}.json`).save(JSON.stringify(verifiedSnap), {
    contentType: 'application/json',
    metadata: { cacheControl: 'public, max-age=120' },
  });

  return { ok: true, username: snap.username, publishedAt: verifiedSnap.publishedAt };
});
