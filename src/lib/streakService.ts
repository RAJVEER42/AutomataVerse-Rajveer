import { db } from './firebase';
import { doc, getDoc, setDoc, Timestamp, enableIndexedDbPersistence } from 'firebase/firestore';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const isBrowser = (): boolean => typeof window !== 'undefined';

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// Convert a Timestamp's local calendar date to a UTC day index so day diffs
// are always exact integers even across Daylight Saving Time transitions.
const getCalendarDayNumber = (timestamp: Timestamp): number => {
  const date = new Date(timestamp.toMillis());
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
};

if (isBrowser()) {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.error('Multiple tabs open, persistence can only be enabled in one tab at a time.');
    } else if (err.code === 'unimplemented') {
      console.error('The current browser does not support all of the features required to enable persistence');
    } else {
      console.error('Error enabling persistence:', err);
    }
  });
}

export interface UserStreak {
  userId: string;
  currentStreak: number;
  highestStreak: number;
  lastLogin: Timestamp;
}

interface QueuedLogin {
  timestamp: number;
}

const getLocalStreak = (userId: string): UserStreak | null => {
  if (!isBrowser()) return null;
  try {
    const streakData = localStorage.getItem(`streak_${userId}`);
    if (streakData) {
      const parsed = JSON.parse(streakData);
      return {
        userId,
        currentStreak: parsed.currentStreak || 0,
        highestStreak: parsed.highestStreak || 0,
        lastLogin: parsed.lastLogin ? Timestamp.fromMillis(parsed.lastLogin) : Timestamp.now(),
      };
    }
    return null;
  } catch (error) {
    console.error('Error reading streak from localStorage:', error);
    return null;
  }
};

const setLocalStreak = (streak: UserStreak): void => {
  if (!isBrowser()) return;
  try {
    const dataToStore = {
      userId: streak.userId,
      currentStreak: streak.currentStreak,
      highestStreak: streak.highestStreak,
      lastLogin: streak.lastLogin.toMillis(),
    };
    localStorage.setItem(`streak_${streak.userId}`, JSON.stringify(dataToStore));
  } catch (error) {
    console.error('Error writing streak to localStorage:', error);
  }
};

const getQueuedLogins = (userId: string): QueuedLogin[] => {
  if (!isBrowser()) return [];
  try {
    const queuedData = localStorage.getItem(`queued_logins_${userId}`);
    return queuedData ? JSON.parse(queuedData) : [];
  } catch (error) {
    console.error('Error reading queued logins from localStorage:', error);
    return [];
  }
};

const setQueuedLogins = (userId: string, logins: QueuedLogin[]): void => {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(`queued_logins_${userId}`, JSON.stringify(logins));
  } catch (error) {
    console.error('Error writing queued logins to localStorage:', error);
  }
};

const calculateStreakFromLogins = (loginDates: Timestamp[]): { currentStreak: number; highestStreak: number; lastLogin: Timestamp } => {
  if (loginDates.length === 0) {
    return { currentStreak: 0, highestStreak: 0, lastLogin: Timestamp.now() };
  }

  const sortedTimestamps = [...loginDates].sort((a, b) => b.toMillis() - a.toMillis());

  let currentStreak = 1;
  let highestStreak = 1;
  let currentDay = getCalendarDayNumber(sortedTimestamps[0]);

  for (let i = 1; i < sortedTimestamps.length; i++) {
    const prevDay = getCalendarDayNumber(sortedTimestamps[i]);
    const diffDays = currentDay - prevDay;

    if (diffDays === 1) {
      currentStreak++;
      if (currentStreak > highestStreak) {
        highestStreak = currentStreak;
      }
    } else if (diffDays > 1) {
      break;
    }
    currentDay = prevDay;
  }

  return {
    currentStreak,
    highestStreak,
    lastLogin: sortedTimestamps[0],
  };
};

export const getUserStreak = async (userId: string): Promise<UserStreak> => {
  try {
    const streakRef = doc(db, 'streaks', userId);
    const streakSnap = await getDoc(streakRef);
    let streakData: UserStreak;

    if (streakSnap.exists()) {
      const data = streakSnap.data();
      streakData = {
        userId,
        currentStreak: data.currentStreak || 0,
        highestStreak: data.highestStreak || 0,
        lastLogin: data.lastLogin || Timestamp.now(),
      };
      setLocalStreak(streakData);
      return streakData;
    }

    // Check for queued logins
    const queuedLogins = getQueuedLogins(userId);
    if (queuedLogins.length > 0) {
      const loginTimestamps = queuedLogins.map((login) => Timestamp.fromMillis(login.timestamp));
      streakData = {
        userId,
        ...calculateStreakFromLogins(loginTimestamps),
      };
      setLocalStreak(streakData);
      return streakData;
    }

    // Fall back to localStorage streak
    const localStreak = getLocalStreak(userId);
    if (localStreak) {
      return localStreak;
    }

    // Default streak if no data
    streakData = {
      userId,
      currentStreak: 0,
      highestStreak: 0,
      lastLogin: Timestamp.now(),
    };
    setLocalStreak(streakData);
    return streakData;
  } catch (error) {
    console.error('Error getting user streak from Firestore:', error);
    // Fall back to queued logins
    const queuedLogins = getQueuedLogins(userId);
    if (queuedLogins.length > 0) {
      const loginTimestamps = queuedLogins.map((login) => Timestamp.fromMillis(login.timestamp));
      const streakData = {
        userId,
        ...calculateStreakFromLogins(loginTimestamps),
      };
      setLocalStreak(streakData);
      return streakData;
    }

    // Fall back to localStorage streak
    const localStreak = getLocalStreak(userId);
    if (localStreak) {
      return localStreak;
    }

    // Default streak
    const defaultStreak = {
      userId,
      currentStreak: 0,
      highestStreak: 0,
      lastLogin: Timestamp.now(),
    };
    setLocalStreak(defaultStreak);
    throw new Error(`Failed to get user streak: ${getErrorMessage(error)}. Using default values.`);
  }
};

/**
 * Update a user's streak based on their login, queuing if Firebase fails
 */
export const updateUserStreak = async (userId: string): Promise<UserStreak> => {
  try {
    const streakRef = doc(db, 'streaks', userId);
    const currentTime = Timestamp.now();

    // Get current streak data
    const currentStreakData = await getUserStreak(userId);

    // Calculate difference in calendar days (DST-safe)
    const diffDays = getCalendarDayNumber(currentTime) - getCalendarDayNumber(currentStreakData.lastLogin);

    let newStreak = currentStreakData.currentStreak;
    let newHighestStreak = currentStreakData.highestStreak;

    if (diffDays > 1 || newStreak === 0) {
      newStreak = 1; // Reset streak or initialize first login streak
    } else if (diffDays === 1) {
      newStreak = currentStreakData.currentStreak + 1; // Increment streak
    }

    if (newStreak > newHighestStreak) {
      newHighestStreak = newStreak;
    }

    const updatedStreak: UserStreak = {
      userId,
      currentStreak: newStreak,
      highestStreak: newHighestStreak,
      lastLogin: currentTime,
    };

    // Update localStorage
    setLocalStreak(updatedStreak);

    // Try to update Firestore
    if (isBrowser() && navigator.onLine) {
      // Sync any queued logins first
      const queuedLogins = getQueuedLogins(userId);
      if (queuedLogins.length > 0) {
        const loginTimestamps = [...queuedLogins.map((login) => Timestamp.fromMillis(login.timestamp)), currentTime];
        const syncedStreak = {
          userId,
          ...calculateStreakFromLogins(loginTimestamps),
        };
        await setDoc(streakRef, syncedStreak);
        setLocalStreak(syncedStreak);
        setQueuedLogins(userId, []); // Clear queue
        return syncedStreak;
      }

      // Update Firestore with current streak
      await setDoc(streakRef, updatedStreak);
      return updatedStreak;
    } else {
      // Queue login if offline
      const queuedLogins = getQueuedLogins(userId);
      queuedLogins.push({ timestamp: currentTime.toMillis() });
      setQueuedLogins(userId, queuedLogins);
      return updatedStreak;
    }
  } catch (error) {
    console.error('Error updating user streak in Firestore:', error);
    // Queue login if Firestore fails
    const queuedLogins = getQueuedLogins(userId);
    queuedLogins.push({ timestamp: Timestamp.now().toMillis() });
    setQueuedLogins(userId, queuedLogins);

    // Calculate streak from queued logins
    const loginTimestamps = queuedLogins.map((login) => Timestamp.fromMillis(login.timestamp));
    const fallbackStreak = {
      userId,
      ...calculateStreakFromLogins(loginTimestamps),
    };
    setLocalStreak(fallbackStreak);
    throw new Error(`Failed to update streak in Firestore: ${getErrorMessage(error)}. Login queued locally.`);
  }
};