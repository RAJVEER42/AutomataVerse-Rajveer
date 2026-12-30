import { db } from './firebase';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  getDocs,
  Timestamp,
  DocumentData,
  onSnapshot
} from 'firebase/firestore';

export interface SavedMachine {
  id?: string;
  userId: string;
  title: string;
  description: string;
  machineUrl: string;
  machineType: string;
  createdAt: Timestamp;
}

const sortMachinesByDate = (machines: SavedMachine[]): SavedMachine[] =>
  machines.sort((a, b) => {
    if (a.createdAt && b.createdAt) {
      return b.createdAt.toMillis() - a.createdAt.toMillis(); // descending order
    }
    return 0;
  });

/**
 * Save a machine to Firebase
 */
export const saveMachine = async (machine: Omit<SavedMachine, 'id' | 'createdAt'>): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'machines'), {
      ...machine,
      createdAt: Timestamp.now()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving machine:', error);
    throw new Error('Failed to save machine');
  }
};

/**
 * Update a saved machine's title or description
 */
export const updateMachine = async (
  machineId: string,
  updates: Partial<Pick<SavedMachine, 'title' | 'description'>>
): Promise<void> => {
  try {
    const machineRef = doc(db, 'machines', machineId);
    await updateDoc(machineRef, updates);
  } catch (error) {
    console.error('Error updating machine:', error);
    throw new Error('Failed to update machine');
  }
};

/**
 * Delete a saved machine from Firebase
 */
export const deleteMachine = async (machineId: string): Promise<void> => {
  try {
    const machineRef = doc(db, 'machines', machineId);
    await deleteDoc(machineRef);
  } catch (error) {
    console.error('Error deleting machine:', error);
    throw new Error('Failed to delete machine');
  }
};

/**
 * Get all machines for a specific user
 */
export const getUserMachines = async (userId: string): Promise<SavedMachine[]> => {
  try {
    const machinesRef = collection(db, 'machines');
    // Create a query that works without a composite index
    const q = query(
      machinesRef,
      where('userId', '==', userId)
      // Removed orderBy to avoid requiring composite index
    );

    const querySnapshot = await getDocs(q);
    const machines: SavedMachine[] = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data() as DocumentData;
      machines.push({
        id: doc.id,
        userId: data.userId,
        title: data.title,
        description: data.description,
        machineUrl: data.machineUrl,
        machineType: data.machineType,
        createdAt: data.createdAt
      });
    });

    // Sort locally instead of in the query
    return sortMachinesByDate(machines);
  } catch (error) {
    console.error('Error getting user machines:', error);
    throw new Error('Failed to get user machines');
  }
};

/**
 * Listen to user machines in real-time
 * @param userId - The user ID to get machines for
 * @param callback - Function to call when machines update
 * @returns A function that unsubscribes the listener
 */
export const listenToUserMachines = (
  userId: string,
  callback: (machines: SavedMachine[]) => void
): (() => void) => {
  const machinesRef = collection(db, 'machines');

  // Create a query that works without a composite index
  // Just filter by userId without ordering for now
  const q = query(
    machinesRef,
    where('userId', '==', userId)
    // Removed orderBy to avoid requiring composite index
  );

  // Set up the listener
  const unsubscribe = onSnapshot(q, (querySnapshot) => {
    const machines: SavedMachine[] = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data() as DocumentData;
      machines.push({
        id: doc.id,
        userId: data.userId,
        title: data.title,
        description: data.description,
        machineUrl: data.machineUrl,
        machineType: data.machineType,
        createdAt: data.createdAt
      });
    });

    // Sort locally instead of in the query
    callback(sortMachinesByDate(machines));
  }, (error) => {
    console.error('Error listening to user machines:', error);

    // Fallback to one-time fetch if listener fails
    getUserMachines(userId)
      .then(machines => {
        callback(sortMachinesByDate(machines));
      })
      .catch(err => console.error('Fallback fetch also failed:', err));
  });

  // Return the unsubscribe function
  return unsubscribe;
}; 