import { db, isFirebaseMock } from "./firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { ScanItem } from "./scans";

export interface UserChallenge {
  id: string;
  name: string;
  description: string;
  progress: number;
  target: number;
  rewardPoints: number;
  completed: boolean;
  category: "plant_based" | "packaging" | "local" | "scans";
}

export interface MonthlyReport {
  month: string; // YYYY-MM
  scansCount: number;
  totalEmissions: number;
  averageScore: number;
  topCategory: string;
  grade: string;
  aiSummary: string;
}

export interface UserProfile {
  userId: string;
  greenPoints: number;
  streak: number;
  lastScanDate: string; // YYYY-MM-DD
  monthlyGoal: number; // in kg CO2e, default 50
  completedChallenges: string[]; // ids of completed challenges
  awardedScans: string[]; // scanIds to prevent duplicate points for same scan
  monthlyReports: MonthlyReport[];
  challenges: UserChallenge[];
}

const DEFAULT_CHALLENGES = (): UserChallenge[] => [
  {
    id: "challenge-scans",
    name: "Carbon Scout",
    description: "Scan 5 products to build your footprint history.",
    progress: 0,
    target: 5,
    rewardPoints: 150,
    completed: false,
    category: "scans",
  },
  {
    id: "challenge-plant",
    name: "Plant-Based Hero",
    description: "Scan 3 plant-based products (fruits, oats, beans, etc.).",
    progress: 0,
    target: 3,
    rewardPoints: 200,
    completed: false,
    category: "plant_based",
  },
  {
    id: "challenge-packaging",
    name: "Zero-Waste Warrior",
    description: "Scan 3 products with cardboard, paper, or biodegradable packaging.",
    progress: 0,
    target: 3,
    rewardPoints: 250,
    completed: false,
    category: "packaging",
  },
  {
    id: "challenge-local",
    name: "Local Champion",
    description: "Scan 3 products manufactured locally in your home region.",
    progress: 0,
    target: 3,
    rewardPoints: 200,
    completed: false,
    category: "local",
  },
];

const getTodayString = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const date = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
};

const getYesterdayString = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const date = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
};

export const getUserProfile = async (userId: string): Promise<UserProfile> => {
  if (isFirebaseMock || !db) {
    const stored = localStorage.getItem(`profile_${userId}`);
    if (stored) {
      const parsed = JSON.parse(stored) as UserProfile;
      // Ensure challenges are present
      if (!parsed.challenges || parsed.challenges.length === 0) {
        parsed.challenges = DEFAULT_CHALLENGES();
      }
      return parsed;
    }
    const initialProfile: UserProfile = {
      userId,
      greenPoints: 0,
      streak: 0,
      lastScanDate: "",
      monthlyGoal: 50,
      completedChallenges: [],
      awardedScans: [],
      monthlyReports: [],
      challenges: DEFAULT_CHALLENGES(),
    };
    localStorage.setItem(`profile_${userId}`, JSON.stringify(initialProfile));
    return initialProfile;
  }

  try {
    const docRef = doc(db, "profiles", userId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data() as UserProfile;
      if (!data.challenges || data.challenges.length === 0) {
        data.challenges = DEFAULT_CHALLENGES();
      }
      return data;
    }
    const initialProfile: UserProfile = {
      userId,
      greenPoints: 0,
      streak: 0,
      lastScanDate: "",
      monthlyGoal: 50,
      completedChallenges: [],
      awardedScans: [],
      monthlyReports: [],
      challenges: DEFAULT_CHALLENGES(),
    };
    await setDoc(docRef, initialProfile);
    return initialProfile;
  } catch (error) {
    console.error("Error getting user profile, falling back to local storage:", error);
    const stored = localStorage.getItem(`profile_${userId}`);
    if (stored) return JSON.parse(stored);
    return {
      userId,
      greenPoints: 0,
      streak: 0,
      lastScanDate: "",
      monthlyGoal: 50,
      completedChallenges: [],
      awardedScans: [],
      monthlyReports: [],
      challenges: DEFAULT_CHALLENGES(),
    };
  }
};

export const saveUserProfile = async (userId: string, profile: UserProfile): Promise<UserProfile> => {
  if (isFirebaseMock || !db) {
    localStorage.setItem(`profile_${userId}`, JSON.stringify(profile));
    return profile;
  }

  try {
    const docRef = doc(db, "profiles", userId);
    await setDoc(docRef, profile);
    return profile;
  } catch (error) {
    console.error("Error saving user profile, falling back to local storage:", error);
    localStorage.setItem(`profile_${userId}`, JSON.stringify(profile));
    return profile;
  }
};

// Main function to award points, update streak and handle challenges
export const processSustainabilityReward = async (
  userId: string,
  scanItem: ScanItem
): Promise<{ profile: UserProfile; pointsEarned: number; streakIncremented: boolean; completedChallenges: string[] }> => {
  const profile = await getUserProfile(userId);
  let pointsEarned = 0;
  let streakIncremented = false;
  const newlyCompletedChallenges: string[] = [];

  // 1. Prevent duplicate rewards for the same scan ID
  if (profile.awardedScans.includes(scanItem.id)) {
    return { profile, pointsEarned: 0, streakIncremented: false, completedChallenges: [] };
  }

  // Add scan to awarded list
  profile.awardedScans.push(scanItem.id);

  // 2. Calculate point rewards
  // Base scan points
  pointsEarned += 50;

  // Grade/Score bonus points
  const score = scanItem.carbonScore.total;
  if (score >= 90) {
    pointsEarned += 100; // Excellent Eco score (A)
  } else if (score >= 75) {
    pointsEarned += 50;  // Good Eco score (B)
  }

  // Sourcing bonus points (local transport score >= 80)
  if (scanItem.carbonScore.transportation >= 80) {
    pointsEarned += 30;
  }

  // Packaging bonus points (circular packaging score >= 80)
  if (scanItem.carbonScore.packaging >= 80) {
    pointsEarned += 30;
  }

  profile.greenPoints += pointsEarned;

  // 3. Update Streak
  const today = getTodayString();
  const yesterday = getYesterdayString();

  if (profile.lastScanDate === yesterday) {
    profile.streak += 1;
    streakIncremented = true;
  } else if (profile.lastScanDate === today) {
    // Already scanned today, keep streak same, no increment
  } else {
    // Streak broken, start fresh at 1
    profile.streak = 1;
    streakIncremented = true;
  }
  profile.lastScanDate = today;

  // 4. Update Challenge Progress
  // Category mapping
  // A scan count challenge
  profile.challenges = profile.challenges.map((c) => {
    if (c.completed) return c;

    let progressIncrement = 0;
    if (c.category === "scans") {
      progressIncrement = 1;
    } else if (c.category === "plant_based") {
      // Check if ingredients are plant based
      const plantBasedTerms = ["oat", "bamboo", "apple", "banana", "bean", "soy", "tofu", "wheat", "rice", "lentil", "chickpea", "pea", "potato", "tomato", "berry", "strawberry", "cocoa", "chocolate"];
      const isPlant = scanItem.ingredients.some((ing) =>
        plantBasedTerms.some((term) => ing.toLowerCase().includes(term))
      ) || ["Food", "Beverages", "Snacks"].includes(scanItem.category) && !scanItem.ingredients.some(ing => ["beef", "pork", "lamb", "chicken", "milk", "butter", "cheese", "cream", "egg", "shrimp", "salmon"].some(meat => ing.toLowerCase().includes(meat)));
      if (isPlant) {
        progressIncrement = 1;
      }
    } else if (c.category === "packaging") {
      const isEcoPack = scanItem.packagingType.toLowerCase().includes("cardboard") ||
        scanItem.packagingType.toLowerCase().includes("paper") ||
        scanItem.packagingType.toLowerCase().includes("biodegradable") ||
        scanItem.packagingType.toLowerCase().includes("tetra pak") ||
        scanItem.packagingType.toLowerCase().includes("no packaging");
      if (isEcoPack) {
        progressIncrement = 1;
      }
    } else if (c.category === "local") {
      // Local is defined by high transportation score (short shipping distance)
      if (scanItem.carbonScore.transportation >= 80) {
        progressIncrement = 1;
      }
    }

    if (progressIncrement > 0) {
      const newProgress = Math.min(c.target, c.progress + progressIncrement);
      const completedNow = newProgress >= c.target;
      if (completedNow) {
        profile.greenPoints += c.rewardPoints;
        profile.completedChallenges.push(c.id);
        newlyCompletedChallenges.push(c.name);
        return { ...c, progress: newProgress, completed: true };
      }
      return { ...c, progress: newProgress };
    }
    return c;
  });

  // Save the updated profile
  await saveUserProfile(userId, profile);

  return {
    profile,
    pointsEarned,
    streakIncremented,
    completedChallenges: newlyCompletedChallenges,
  };
};

export const updateCarbonGoal = async (userId: string, goal: number): Promise<UserProfile> => {
  const profile = await getUserProfile(userId);
  profile.monthlyGoal = goal;
  return await saveUserProfile(userId, profile);
};
