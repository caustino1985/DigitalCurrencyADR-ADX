import { collection, doc, getDocs, orderBy, query, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { GoogleWalletXfer } from '../types';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function saveGoogleWalletXferToFirestore(xfer: GoogleWalletXfer): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;

  const docId = xfer.xferId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${currentUser.uid}/google_wallet_xfers/${docId}`;
  try {
    await setDoc(doc(db, 'users', currentUser.uid, 'google_wallet_xfers', docId), {
      id: docId,
      userId: currentUser.uid,
      direction: xfer.direction.slice(0, 32),
      asset: xfer.asset.slice(0, 16),
      amount: Number(xfer.amount),
      usdValue: Number(xfer.usdValue),
      feeUsd: Number(xfer.feeUsd),
      recipientEmail: xfer.recipientEmail.slice(0, 256),
      passObjectId: xfer.passObjectId.slice(0, 128),
      signingMode: xfer.signingMode.slice(0, 32),
      status: xfer.status.slice(0, 32),
      memo: (xfer.memo || '').slice(0, 256),
      createdAt: xfer.createdAt.slice(0, 64),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function listGoogleWalletXfersFromFirestore(): Promise<any[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) return [];

  const path = `users/${currentUser.uid}/google_wallet_xfers`;
  try {
    const q = query(collection(db, 'users', currentUser.uid, 'google_wallet_xfers'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}
