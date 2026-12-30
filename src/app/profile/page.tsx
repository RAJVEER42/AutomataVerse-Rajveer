"use client";

import { useState, useEffect } from "react";
import { useTheme } from "../context/ThemeContext";
import Navbar from "../components/Navbar";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { logoutUser } from "../store/authSlice";
import { useRouter } from "next/navigation";
import {
  getUserMachines,
  listenToUserMachines,
  updateMachine,
  deleteMachine,
  SavedMachine,
} from "../../lib/machineService";
import { getUserStreak, updateUserStreak } from "../../lib/streakService";
import { getSimulationCount } from "../../lib/simulationStatsService";
import { Timestamp } from "firebase/firestore";

// Machine details modal
interface MachineModalProps {
  machine: SavedMachine | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (machineId: string, updates: { title: string; description: string }) => Promise<void>;
  onDelete: (machineId: string) => Promise<void>;
}

const MachineDetailsModal: React.FC<MachineModalProps> = ({
  machine,
  isOpen,
  onClose,
  onUpdate,
  onDelete,
}) => {
  const { theme } = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (machine) {
      setEditTitle(machine.title);
      setEditDescription(machine.description || "");
      setIsEditing(false);
      setIsConfirmingDelete(false);
      setActionError(null);
    }
  }, [machine, isOpen]);

  if (!machine || !isOpen) return null;

  const handleSaveEdit = async () => {
    if (!machine.id || !editTitle.trim()) {
      setActionError("Title cannot be empty.");
      return;
    }
    setIsSubmitting(true);
    setActionError(null);
    try {
      await onUpdate(machine.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
      });
      setIsEditing(false);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to update machine.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!machine.id) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      await onDelete(machine.id);
      onClose();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to delete machine.");
      setIsConfirmingDelete(false);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Format timestamp to readable date
  const formatDate = (timestamp: Timestamp) => {
    if (!timestamp || !timestamp.toDate) return "Unknown date";
    
    const date = timestamp.toDate();
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  // Navigate to the machine
  const openMachine = () => {
    window.open(machine.machineUrl.startsWith('http') 
      ? machine.machineUrl 
      : `${window.location.origin}${machine.machineUrl}`, 
      '_blank'
    );
  };
  
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose}></div>
      <div className={`relative rounded-lg shadow-lg w-full max-w-md p-6 ${
        theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'
      }`}>
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xl font-semibold pr-8">{machine.title}</h3>
          <button
            onClick={onClose}
            className={`rounded-full p-1 ${theme === 'dark' ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
        
        <div className="mb-4">
          <div className={`p-3 rounded ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-100'} flex items-center`}>
            <div className="mr-3">
              {machine.machineType.includes('Turing') ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M2 5a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V5zm3.293 1.293a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L7.586 10 5.293 7.707a1 1 0 010-1.414zM11 12a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
                </svg>
              ) : machine.machineType.includes('Pushdown') ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-purple-500" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                </svg>
              ) : machine.machineType.includes('Non-deterministic') ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-500" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM14 11a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" />
                </svg>
              ) : machine.machineType.includes('Deterministic') ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : machine.machineType.includes('Moore') ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-teal-500" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M11 17a1 1 0 001.447.894l4-2A1 1 0 0017 15V9.236a1 1 0 00-1.447-.894l-4 2a1 1 0 00-.553.894V17zM15.211 6.276a1 1 0 000-1.788l-4.764-2.382a1 1 0 00-.894 0L4.789 4.488a1 1 0 000 1.788l4.764 2.382a1 1 0 00.894 0l4.764-2.382zM4.447 8.342A1 1 0 003 9.236V15a1 1 0 00.553.894l4 2A1 1 0 009 17v-5.764a1 1 0 00-.553-.894l-4-2z" />
                </svg>
              ) : machine.machineType.includes('Mealy') ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M13 7H7v6h6V7z" />
                  <path fillRule="evenodd" d="M7 2a1 1 0 012 0v1h2V2a1 1 0 112 0v1h2a2 2 0 012 2v2h1a1 1 0 110 2h-1v2h1a1 1 0 110 2h-1v2a2 2 0 01-2 2h-2v1a1 1 0 11-2 0v-1H9v1a1 1 0 11-2 0v-1H5a2 2 0 01-2-2v-2H2a1 1 0 110-2h1V9H2a1 1 0 010-2h1V5a2 2 0 012-2h2V2zM5 5h10v10H5V5z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-teal-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                </svg>
              )}
            </div>
            <div>
              <p className="text-sm font-medium">
                {machine.machineType}
              </p>
            </div>
          </div>
        </div>
        
        <div className="mb-4">
          <p className={`text-sm mb-1 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Description:</p>
          {isEditing ? (
            <div className="space-y-3">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Machine title"
                className={`w-full px-3 py-2 rounded border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  theme === 'dark'
                    ? 'bg-gray-700 border-gray-600 text-white'
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
              />
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Description (optional)"
                rows={3}
                className={`w-full px-3 py-2 rounded border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  theme === 'dark'
                    ? 'bg-gray-700 border-gray-600 text-white'
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
              />
            </div>
          ) : (
            <div className={`p-3 rounded ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-100'}`}>
              <p className="text-sm">
                {machine.description || "No description provided."}
              </p>
            </div>
          )}
        </div>

        {actionError && (
          <p className="mb-3 text-sm text-red-500">{actionError}</p>
        )}

        <div className="mb-6">
          <p className={`text-sm mb-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>
            Created: {formatDate(machine.createdAt)}
          </p>
        </div>

        {isConfirmingDelete ? (
          <div className={`p-3 mb-4 rounded border ${
            theme === 'dark' ? 'bg-red-900/30 border-red-700' : 'bg-red-50 border-red-200'
          }`}>
            <p className={`text-sm mb-3 ${theme === 'dark' ? 'text-red-200' : 'text-red-700'}`}>
              Permanently delete &ldquo;{machine.title}&rdquo;?
            </p>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setIsConfirmingDelete(false)}
                disabled={isSubmitting}
                className={`px-3 py-1.5 text-sm rounded ${
                  theme === 'dark' ? 'bg-gray-700 hover:bg-gray-600 text-white' : 'bg-gray-200 hover:bg-gray-300 text-gray-800'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="px-3 py-1.5 text-sm rounded bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
              >
                {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex space-x-2">
            {machine.id && !isEditing && !isConfirmingDelete && (
              <>
                <button
                  onClick={() => setIsEditing(true)}
                  className={`px-3 py-2 text-sm rounded ${
                    theme === 'dark'
                      ? 'bg-gray-700 hover:bg-gray-600 text-teal-300'
                      : 'bg-gray-100 hover:bg-gray-200 text-teal-700'
                  }`}
                >
                  Edit
                </button>
                <button
                  onClick={() => setIsConfirmingDelete(true)}
                  className={`px-3 py-2 text-sm rounded ${
                    theme === 'dark'
                      ? 'bg-gray-700 hover:bg-red-900/50 text-red-400'
                      : 'bg-gray-100 hover:bg-red-100 text-red-600'
                  }`}
                >
                  Delete
                </button>
              </>
            )}
          </div>

          <div className="flex justify-end space-x-2">
            {isEditing ? (
              <>
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setEditTitle(machine.title);
                    setEditDescription(machine.description || "");
                    setActionError(null);
                  }}
                  disabled={isSubmitting}
                  className={`px-4 py-2 text-sm rounded ${
                    theme === 'dark'
                      ? 'bg-gray-700 hover:bg-gray-600 text-white'
                      : 'bg-gray-200 hover:bg-gray-300 text-gray-800'
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm rounded bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save'}
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onClose}
                  className={`px-4 py-2 text-sm rounded ${
                    theme === 'dark'
                      ? 'bg-gray-700 hover:bg-gray-600 text-white'
                      : 'bg-gray-200 hover:bg-gray-300 text-gray-800'
                  }`}
                >
                  Close
                </button>
                <button
                  onClick={openMachine}
                  className={`px-4 py-2 text-sm rounded flex items-center ${
                    theme === 'dark'
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-blue-500 hover:bg-blue-600 text-white'
                  }`}
                >
                  <span>Open Machine</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="ml-1 h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                  </svg>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Streak popup modal
const StreakPopup: React.FC<{ isOpen: boolean; onClose: () => void; streak: number; highestStreak: number; message: string }> = ({ isOpen, onClose, streak, highestStreak, message }) => {
  const { theme } = useTheme();
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose}></div>
      <div className={`relative rounded-lg shadow-lg w-full max-w-sm p-6 text-center bg-white text-gray-900`}>
        <h3 className="text-xl font-semibold mb-2">Great! Your streak increased by 1</h3>
        <p className="text-4xl font-bold mb-2" style={{ color: '#70D9C2' }}>{streak} days</p>
        <p className="text-sm mb-4">Highest streak: {highestStreak} days</p>
        <p className="text-sm mb-4">{message}</p>
        <button
          onClick={onClose}
          className={`px-4 py-2 rounded ${
            theme === 'dark'
              ? 'bg-blue-600 hover:bg-blue-700 text-white'
              : 'bg-blue-500 hover:bg-blue-600 text-white'
          }`}
        >
          Continue
        </button>
      </div>
    </div>
  );
};

// Error popup modal
const ErrorPopup: React.FC<{ isOpen: boolean; onClose: () => void; message: string }> = ({ isOpen, onClose, message }) => {
  const { theme } = useTheme();
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose}></div>
      <div className={`relative rounded-lg shadow-lg w-full max-w-sm p-6 text-center bg-white text-gray-900`}>
        <h3 className="text-xl font-semibold mb-2 text-red-600">Sync Error</h3>
        <p className="text-sm mb-4">{message}</p>
        <p className="text-sm mb-4">Your login has been recorded locally and will sync when connectivity is restored.</p>
        <button
          onClick={onClose}
          className={`px-4 py-2 rounded ${
            theme === 'dark'
              ? 'bg-blue-600 hover:bg-blue-700 text-white'
              : 'bg-blue-500 hover:bg-blue-600 text-white'
          }`}
        >
          OK
        </button>
      </div>
    </div>
  );
};

// Create a client-only component for the profile picture to avoid hydration issues
const ProfilePicture = dynamic(
  () => Promise.resolve(({ user }: { user: any }) => {
    return user?.photoURL ? (
      <Image
        src={user.photoURL}
        alt={user.displayName || "User"}
        width={128}
        height={128}
        className="h-full w-full object-cover"
        onError={(e) => {
          const target = e.target as HTMLImageElement;
          target.onerror = null; // Prevent infinite loop
          target.style.display = "none"; // Hide the image
        }}
        unoptimized={true} // Skip Next.js image optimization for external URLs
      />
    ) : (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-16 w-16 text-gray-400 dark:text-gray-300"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
        />
      </svg>
    );
  }),
  { ssr: false }
);

// Create a client-only component for user information to avoid hydration issues
const UserInfo = dynamic(
  () => Promise.resolve(({ user }: { user: any }) => {
    return (
      <>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {user?.displayName || "User"}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Member since{" "}
          {new Date().toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })}
        </p>
      </>
    );
  }),
  { ssr: false }
);

// Create a client-only component for contact information to avoid hydration issues
const ContactInfo = dynamic(
  () => Promise.resolve(({ user, isDark }: { user: any; isDark: boolean }) => {
    return (
      <div
        className={`p-4 rounded-lg ${isDark ? "bg-gray-700" : "bg-gray-100"}`}
      >
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
          Contact Information
        </h2>
        <div className="space-y-2">
          <div className="flex items-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-gray-500 dark:text-gray-400 mr-2"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
              <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
            </svg>
            <span className="text-gray-700 dark:text-gray-300">
              {user?.email || "email@example.com"}
            </span>
          </div>
        </div>
      </div>
    );
  }),
  { ssr: false }
);

export default function ProfilePage() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const themeColor = "#70D9C2";
  const router = useRouter();
  const dispatch = useAppDispatch();

  // Get user data from Redux store
  const { user } = useAppSelector((state) => state.auth);

  // Client-side only flag to prevent hydration issues
  const [isClient, setIsClient] = useState(false);
  
  // Machine details modal
  const [selectedMachine, setSelectedMachine] = useState<SavedMachine | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // User's saved machines
  const [savedMachines, setSavedMachines] = useState<SavedMachine[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // State for error handling
  const [error, setError] = useState<string | null>(null);
  const [showErrorPopup, setShowErrorPopup] = useState(false);

  // Streak states
  const [streak, setStreak] = useState(0);
  const [highestStreak, setHighestStreak] = useState(0);
  const [showStreakPopup, setShowStreakPopup] = useState(false);
  const [motivationalMessage, setMotivationalMessage] = useState("");
  const [isStreakLoading, setIsStreakLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  // Motivational messages array
  const messages = [
    "Keep it up! Consistency is key to mastering automata.",
    "You're on fire! One more day closer to expertise.",
    "Great job! Your dedication is paying off.",
    "Awesome! Maintain this momentum for great results.",
    "Well done! Every day counts towards your goals."
  ];

  useEffect(() => {
    setIsClient(true);
    
    // Use real-time listener for saved machines
    let unsubscribe: (() => void) | undefined;
    
    if (user?.uid) {
      setIsLoading(true);
      setError(null); // Reset error state when fetching
      
      try {
        // Set up real-time listener for machines
        unsubscribe = listenToUserMachines(user.uid, (machines) => {
          setSavedMachines(machines);
          setIsLoading(false);
        });
      } catch (error) {
        console.error('Error setting up machines listener:', error);
        setIsLoading(false);
        setError('There was a problem loading your machines. Please try again later.');
        setShowErrorPopup(true);
      }

      // Handle streak logic
      const userId = user.uid;
      if (!userId) return;
      const handleStreak = async () => {
        setIsStreakLoading(true);
        try {
          // Check network status
          setIsOffline(!navigator.onLine);

          // Fetch previous streak BEFORE updating
          const previous = await getUserStreak(userId);
          const updated = await updateUserStreak(userId);
          
          setStreak(updated.currentStreak);
          setHighestStreak(updated.highestStreak);

          // Show popup only if streak increased
          if (updated.currentStreak > previous.currentStreak) {
            setMotivationalMessage(messages[Math.floor(Math.random() * messages.length)]);
            setShowStreakPopup(true);
          }
        } catch (err: unknown) {
          console.error('Failed to handle streak:', err);
          setError(err instanceof Error ? err.message : 'Failed to update streak.');
          setShowErrorPopup(true);
          // Use local streak data if available
          try {
            const rawLocalStreak = localStorage.getItem(`streak_${userId}`);
            if (rawLocalStreak) {
              const localStreak = JSON.parse(rawLocalStreak);
              if (localStreak && localStreak.currentStreak != null) {
                setStreak(localStreak.currentStreak);
                setHighestStreak(localStreak.highestStreak);
              }
            }
          } catch (parseErr) {
            console.error('Failed to parse local streak data:', parseErr);
          }
        } finally {
          setIsStreakLoading(false);
        }
      };

      handleStreak();
    }
    
    // Clean up listener when component unmounts or user changes
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user?.uid]);

  // Stats section data with real counts
  const simulationsRun = user?.uid && isClient ? getSimulationCount(user.uid) : 0;
  const stats = [
    { name: "Automata Created", value: savedMachines.length.toString() },
    { name: "Simulations Run", value: simulationsRun.toString() },
    { name: "Saved Projects", value: savedMachines.length.toString() },
  ];

  // Filter & sort state for saved machines
  const [machineSearch, setMachineSearch] = useState("");
  const [machineTypeFilter, setMachineTypeFilter] = useState("ALL");
  const [machineSort, setMachineSort] = useState<"newest" | "oldest" | "az" | "za">("newest");

  const filteredMachines = savedMachines
    .filter((machine) => {
      const q = machineSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        machine.title.toLowerCase().includes(q) ||
        (machine.description || "").toLowerCase().includes(q);

      const typeLower = machine.machineType.toLowerCase();
      const matchesType =
        machineTypeFilter === "ALL" ||
        (machineTypeFilter === "DFA" && typeLower.includes("deterministic") && !typeLower.includes("non-deterministic")) ||
        (machineTypeFilter === "NFA" && typeLower.includes("non-deterministic")) ||
        (machineTypeFilter === "PDA" && typeLower.includes("pushdown")) ||
        (machineTypeFilter === "TM" && typeLower.includes("turing")) ||
        (machineTypeFilter === "FSM" && (typeLower.includes("moore") || typeLower.includes("mealy") || typeLower.includes("fsm")));

      return matchesSearch && matchesType;
    })
    .sort((a, b) => {
      if (machineSort === "oldest") {
        return (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0);
      }
      if (machineSort === "az") {
        return a.title.localeCompare(b.title);
      }
      if (machineSort === "za") {
        return b.title.localeCompare(a.title);
      }
      return (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);
    });

  const handleUpdateMachine = async (
    machineId: string,
    updates: { title: string; description: string }
  ) => {
    await updateMachine(machineId, updates);
    setSavedMachines((prev) =>
      prev.map((m) => (m.id === machineId ? { ...m, ...updates } : m))
    );
    setSelectedMachine((prev) =>
      prev && prev.id === machineId ? { ...prev, ...updates } : prev
    );
  };

  const handleDeleteMachine = async (machineId: string) => {
    await deleteMachine(machineId);
    setSavedMachines((prev) => prev.filter((m) => m.id !== machineId));
    setSelectedMachine(null);
  };
  
  // Format date for display
  const formatDate = (timestamp: Timestamp) => {
    if (!timestamp || !timestamp.toDate) return "Unknown date";
    
    const now = new Date();
    const date = timestamp.toDate();
    
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      return "Today";
    } else if (days === 1) {
      return "Yesterday";
    } else if (days < 7) {
      return `${days} days ago`;
    } else if (days < 30) {
      const weeks = Math.floor(days / 7);
      return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }
  };
  
  // Open machine details modal
  const openMachineDetails = (machine: SavedMachine) => {
    setSelectedMachine(machine);
    setIsModalOpen(true);
  };

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser()).unwrap();
      // Clear localStorage streak data on logout
      if (user?.uid) {
        localStorage.removeItem(`streak_${user.uid}`);
        localStorage.removeItem(`queued_logins_${user.uid}`);
      }
      router.push("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      setError('Failed to log out. Please try again.');
      setShowErrorPopup(true);
    }
  };

  return (
    <div
      className={`min-h-screen ${
        isDark ? "bg-gray-900 text-white" : "bg-gray-50 text-gray-900"
      }`}
    >
      {/* Fixed Header */}
      <Navbar onThemeChange={toggleTheme} currentTheme={theme} />

      {/* Profile Content */}
      <div className="pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
          {/* Profile Header */}
          <div className="relative h-48 bg-gradient-to-r from-teal-500 to-blue-500">
            <div className="absolute -bottom-16 left-6 sm:left-8">
              <div
                className={`h-32 w-32 rounded-full border-4 ${
                  isDark ? "border-gray-800" : "border-white"
                } overflow-hidden`}
              >
                <div className="bg-gray-300 dark:bg-gray-600 h-full w-full flex items-center justify-center">
                  <ProfilePicture user={user} />
                </div>
              </div>
            </div>

            <div className="absolute top-4 right-4">
              <button
                onClick={handleLogout}
                className="bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-4 py-2 rounded-md shadow-sm text-sm font-medium transition-colors"
              >
                Logout
              </button>
            </div>
          </div>

          {/* Profile Info */}
          <div className="pt-16 pb-6 px-6 sm:px-8">
            <div className="flex flex-wrap justify-between items-start">
              <div className="w-full md:w-7/12">
                {isClient ? (
                  <UserInfo user={user} />
                ) : (
                  <>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                      User
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Member since{" "}
                      {new Date().toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </>
                )}
                <p className="mt-4 text-gray-700 dark:text-gray-300">
                  Enthusiast in automata theory and formal languages. I love
                  exploring computational models and solving complex problems.
                </p>
              </div>

              <div className="w-full md:w-4/12 mt-6 md:mt-0">
                {isClient ? (
                  <ContactInfo user={user} isDark={isDark} />
                ) : (
                  <div
                    className={`p-4 rounded-lg ${
                      isDark ? "bg-gray-700" : "bg-gray-100"
                    }`}
                  >
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                      Contact Information
                    </h2>
                    <div className="space-y-2">
                      <div className="flex items-center">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5 text-gray-500 dark:text-gray-400 mr-2"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                          <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                        </svg>
                        <span className="text-gray-700 dark:text-gray-300">
                          email@example.com
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Stats Section */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"
          } gap-4 sm:gap-6 mt-6`}
        >
          {stats.map((stat, index) => (
            <div
              key={index}
              className={`p-6 rounded-lg shadow text-center ${
                isDark ? "bg-gray-800" : "bg-white"
              }`}
            >
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                {stat.name}
              </p>
              <p
                className="mt-2 text-3xl font-semibold"
                style={{ color: themeColor }}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Streak Section */}
        <div
          className={`mt-6 rounded-lg shadow overflow-hidden ${
            isDark ? "bg-gray-800" : "bg-white"
          }`}
        >
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Daily Login Streak
            </h2>
          </div>
          <div className="p-6 text-center">
            {isStreakLoading ? (
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                Loading streak...
              </p>
            ) : (
              <>
                <div className="flex justify-center items-center mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-orange-500 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.494 31.494 0 00-.738 3.858c-.043.564.442.337.035.3-.536-.061-1.083-.095-1.146.116-.039.169-.159.33-.469.331-.297.001-.75-.29-.986-.593a18.38 18.38 0 00-3.2-2.735c-.306-.247-.815-.211-.822.176-.011.71.031 1.414.119 2.102.424 3.355 2.534 6.211 5.745 7.158a1 1 0 00.88-.082 9.03 9.03 0 003.742-4.98c.24-.69.445-1.36.546-2.027.373-2.205.369-4.398-.004-6.602-.169-.815-.393-1.6-.67-2.355zM12 15.5a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0z" clipRule="evenodd" />
                  </svg>
                  <p className="text-4xl font-bold" style={{ color: themeColor }}>
                    {streak}
                  </p>
                  <span className="text-xl ml-1 text-gray-500 dark:text-gray-400">days</span>
                </div>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'} mb-2`}>
                  Highest streak: {highestStreak} days
                </p>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {isOffline
                    ? 'Offline: Using local data, will sync when reconnected.'
                    : error
                      ? 'Using local data due to sync issue.'
                      : 'Log in every day to keep your streak going!'}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Saved Machines */}
        <div
          className={`mt-6 rounded-lg shadow overflow-hidden ${
            isDark ? "bg-gray-800" : "bg-white"
          }`}
        >
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Saved Machines
              </h2>
              {!isLoading && !error && (
                <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {filteredMachines.length} of {savedMachines.length} {savedMachines.length === 1 ? 'machine' : 'machines'}
                </p>
              )}
            </div>
            {!isLoading && !error && savedMachines.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={machineSearch}
                  onChange={(e) => setMachineSearch(e.target.value)}
                  placeholder="Search machines..."
                  className={`px-3 py-1.5 text-sm rounded border focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                    isDark
                      ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400'
                      : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                  }`}
                />
                <select
                  value={machineTypeFilter}
                  onChange={(e) => setMachineTypeFilter(e.target.value)}
                  aria-label="Filter by machine type"
                  className={`px-3 py-1.5 text-sm rounded border focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                    isDark
                      ? 'bg-gray-700 border-gray-600 text-white'
                      : 'bg-white border-gray-300 text-gray-900'
                  }`}
                >
                  <option value="ALL">All Types</option>
                  <option value="DFA">DFA</option>
                  <option value="NFA">NFA</option>
                  <option value="PDA">PDA</option>
                  <option value="TM">Turing Machine</option>
                  <option value="FSM">FSM</option>
                </select>
                <select
                  value={machineSort}
                  onChange={(e) => setMachineSort(e.target.value as "newest" | "oldest" | "az" | "za")}
                  aria-label="Sort saved machines"
                  className={`px-3 py-1.5 text-sm rounded border focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                    isDark
                      ? 'bg-gray-700 border-gray-600 text-white'
                      : 'bg-white border-gray-300 text-gray-900'
                  }`}
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="az">Title A–Z</option>
                  <option value="za">Title Z–A</option>
                </select>
              </div>
            )}
          </div>
          
          {error ? (
            <div className="p-6 text-center">
              <p className={`text-sm ${isDark ? 'text-red-400' : 'text-red-500'} mb-2`}>
                {error}
              </p>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                If this persists, an index might need to be created in Firestore. Please contact the administrator.
              </p>
            </div>
          ) : isLoading ? (
            <div className="p-6 text-center">
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                Loading your saved machines...
              </p>
            </div>
          ) : savedMachines.length === 0 ? (
            <div className="p-6 text-center">
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                You haven't saved any machines yet. Create and save a machine to see it here.
              </p>
            </div>
          ) : filteredMachines.length === 0 ? (
            <div className="p-6 text-center">
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                No machines match your current search or filter.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredMachines.map((machine) => (
                <div 
                  key={machine.id} 
                  className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                  onClick={() => openMachineDetails(machine)}
                >
                  <div className="flex items-start">
                    <div
                      className={`p-2 rounded-full ${
                        isDark ? "bg-gray-700" : "bg-gray-100"
                      } mr-4`}
                    >
                      {machine.machineType.includes('Turing') ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M2 5a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V5zm3.293 1.293a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L7.586 10 5.293 7.707a1 1 0 010-1.414zM11 12a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
                        </svg>
                      ) : machine.machineType.includes('Pushdown') ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-500" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                        </svg>
                      ) : machine.machineType.includes('Non-deterministic') ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-500" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM14 11a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" />
                        </svg>
                      ) : machine.machineType.includes('Deterministic') ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      ) : machine.machineType.includes('Moore') ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-teal-500" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M11 17a1 1 0 001.447.894l4-2A1 1 0 0017 15V9.236a1 1 0 00-1.447-.894l-4 2a1 1 0 00-.553.894V17zM15.211 6.276a1 1 0 000-1.788l-4.764-2.382a1 1 0 00-.894 0L4.789 4.488a1 1 0 000 1.788l4.764 2.382a1 1 0 00.894 0l4.764-2.382zM4.447 8.342A1 1 0 003 9.236V15a1 1 0 00.553.894l4 2A1 1 0 009 17v-5.764a1 1 0 00-.553-.894l-4-2z" />
                        </svg>
                      ) : machine.machineType.includes('Mealy') ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M13 7H7v6h6V7z" />
                          <path fillRule="evenodd" d="M7 2a1 1 0 012 0v1h2V2a1 1 0 112 0v1h2a2 2 0 012 2v2h1a1 1 0 110 2h-1v2h1a1 1 0 110 2h-1v2a2 2 0 01-2 2h-2v1a1 1 0 11-2 0v-1H9v1a1 1 0 11-2 0v-1H5a2 2 0 01-2-2v-2H2a1 1 0 110-2h1V9H2a1 1 0 010-2h1V5a2 2 0 012-2h2V2zM5 5h10v10H5V5z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-teal-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-medium text-gray-900 dark:text-white">
                        <span className="font-semibold">{machine.title}</span>
                      </h3>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        {machine.machineType} • {formatDate(machine.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      
      {/* Machine details modal */}
      <MachineDetailsModal
        machine={selectedMachine}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpdate={handleUpdateMachine}
        onDelete={handleDeleteMachine}
      />
      
      {/* Streak popup */}
      <StreakPopup
        isOpen={showStreakPopup}
        onClose={() => setShowStreakPopup(false)}
        streak={streak}
        highestStreak={highestStreak}
        message={motivationalMessage}
      />
      
      {/* Error popup */}
      <ErrorPopup
        isOpen={showErrorPopup}
        onClose={() => setShowErrorPopup(false)}
        message={error || 'An error occurred.'}
      />
    </div>
  );
}