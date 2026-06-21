import { db, isFirebaseMock } from "./firebase";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  getDoc,
} from "firebase/firestore";

export interface CarbonScoreDetails {
  total: number; // 0-100 score, higher is better (eco-friendly)
  ingredients: number;
  manufacturing: number;
  packaging: number;
  transportation: number;
}

export interface RawEmissionsDetails {
  total_kg_co2e: number;
  ingredients_kg: number;
  manufacturing_kg: number;
  packaging_kg: number;
  transportation_kg: number;
}

export interface ScanItem {
  id: string;
  userId: string;
  imageUrl: string;
  productName: string;
  brand: string;
  category: string;
  ingredients: string[];
  manufacturingLocation: string;
  packagingType: string;
  carbonScore: CarbonScoreDetails;
  rawEmissions: RawEmissionsDetails;
  ecoTips: string[];
  timestamp: number;
}

// Fallback generator for older scans or missing data
export const calculateFallbackEmissions = (score: CarbonScoreDetails): RawEmissionsDetails => {
  return {
    total_kg_co2e: parseFloat(((100 - score.total) * 0.012).toFixed(3)),
    ingredients_kg: parseFloat(((100 - score.ingredients) * 0.004).toFixed(3)),
    manufacturing_kg: parseFloat(((100 - score.manufacturing) * 0.0035).toFixed(3)),
    packaging_kg: parseFloat(((100 - score.packaging) * 0.0025).toFixed(3)),
    transportation_kg: parseFloat(((100 - score.transportation) * 0.002).toFixed(3)),
  };
};

// Pre-seeded scans for a beautiful first impression in mock/dev mode
const SEEDED_SCANS = (): ScanItem[] => [
  {
    id: "seed-1",
    userId: "mock-user-123",
    imageUrl: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=500&q=80",
    productName: "Organic Oat Milk",
    brand: "Oatley Co.",
    category: "Beverages",
    ingredients: ["Water", "Oats", "Rapeseed oil", "Calcium carbonate", "Dipotassium phosphate", "Salt"],
    manufacturingLocation: "Sweden",
    packagingType: "Recyclable Tetra Pak Carton",
    carbonScore: {
      total: 82, // Out of 100, where 100 is perfect
      ingredients: 85,
      manufacturing: 78,
      packaging: 88,
      transportation: 65,
    },
    rawEmissions: {
      total_kg_co2e: 0.28,
      ingredients_kg: 0.15,
      manufacturing_kg: 0.05,
      packaging_kg: 0.03,
      transportation_kg: 0.05
    },
    ecoTips: [
      "Oat-based dairy alternatives cut carbon output by up to 70% compared to traditional cow milk.",
      "Carton packaging is lightweight, minimizing shipping footprint. Remember to fold and recycle!"
    ],
    timestamp: Date.now() - 3600000 * 2, // 2 hours ago
  },
  {
    id: "seed-2",
    userId: "mock-user-123",
    imageUrl: "https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=500&q=80",
    productName: "Eco Laundry Detergent Sheets",
    brand: "Earth Breeze",
    category: "Household",
    ingredients: ["Glycerol", "Primary alcohol ethoxylate", "Sodium dodecyl sulfate", "Polyvinyl alcohol", "Water"],
    manufacturingLocation: "North America",
    packagingType: "Biodegradable Cardboard Envelope",
    carbonScore: {
      total: 94,
      ingredients: 90,
      manufacturing: 88,
      packaging: 99,
      transportation: 95,
    },
    rawEmissions: {
      total_kg_co2e: 0.08,
      ingredients_kg: 0.03,
      manufacturing_kg: 0.02,
      packaging_kg: 0.01,
      transportation_kg: 0.02
    },
    ecoTips: [
      "Zero plastic waste! The cardboard folder dissolves or composts completely within 3 months.",
      "Eliminating heavy water content saves significant transportation energy (reduces fuel consumption by 90%)."
    ],
    timestamp: Date.now() - 3600000 * 24, // 1 day ago
  },
  {
    id: "seed-3",
    userId: "mock-user-123",
    imageUrl: "https://images.unsplash.com/photo-1599305090598-6152579dae13?auto=format&fit=crop&w=500&q=80",
    productName: "Aluminum Sparkling Water",
    brand: "Liquid Death",
    category: "Beverages",
    ingredients: ["Carbonated water", "Natural agave nectar", "Citric acid"],
    manufacturingLocation: "Austria",
    packagingType: "Recyclable Aluminum Can",
    carbonScore: {
      total: 68,
      ingredients: 95,
      manufacturing: 70,
      packaging: 92,
      transportation: 35,
    },
    rawEmissions: {
      total_kg_co2e: 0.65,
      ingredients_kg: 0.10,
      manufacturing_kg: 0.12,
      packaging_kg: 0.18,
      transportation_kg: 0.25
    },
    ecoTips: [
      "Aluminum is infinitely recyclable; over 70% of all aluminum ever produced is still in use today.",
      "Due to being imported from Austria, shipping emissions are elevated. Consider local water alternatives."
    ],
    timestamp: Date.now() - 3600000 * 48, // 2 days ago
  }
];

export const getScans = async (userId: string): Promise<ScanItem[]> => {
  if (isFirebaseMock || !db) {
    const stored = localStorage.getItem(`scans_${userId}`);
    if (stored) {
      const items = JSON.parse(stored) as ScanItem[];
      return items.map((item) => ({
        ...item,
        rawEmissions: item.rawEmissions || calculateFallbackEmissions(item.carbonScore),
      }));
    }
    // Initialize mock database with seeds for a premium feel
    const seeds = SEEDED_SCANS();
    localStorage.setItem(`scans_${userId}`, JSON.stringify(seeds));
    return seeds;
  }

  try {
    const scansRef = collection(db, "scans");
    const q = query(
      scansRef,
      where("userId", "==", userId),
      orderBy("timestamp", "desc")
    );
    const querySnapshot = await getDocs(q);
    const items: ScanItem[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const carbonScore = data.carbonScore;
      items.push({
        id: docSnap.id,
        userId: data.userId,
        imageUrl: data.imageUrl,
        productName: data.productName,
        brand: data.brand,
        category: data.category,
        ingredients: data.ingredients || [],
        manufacturingLocation: data.manufacturingLocation || "Unknown",
        packagingType: data.packagingType || "Unknown",
        carbonScore,
        rawEmissions: data.rawEmissions || calculateFallbackEmissions(carbonScore),
        ecoTips: data.ecoTips || [],
        timestamp: data.timestamp?.seconds ? data.timestamp.seconds * 1000 : Date.now(),
      });
    });
    return items;
  } catch (error) {
    console.error("Error getting Firestore scans, falling back to local storage:", error);
    const stored = localStorage.getItem(`scans_${userId}`);
    if (stored) {
      const items = JSON.parse(stored) as ScanItem[];
      return items.map((item) => ({
        ...item,
        rawEmissions: item.rawEmissions || calculateFallbackEmissions(item.carbonScore),
      }));
    }
    return [];
  }
};

export const getScanById = async (userId: string, scanId: string): Promise<ScanItem | null> => {
  if (isFirebaseMock || !db) {
    const list = await getScans(userId);
    return list.find((item) => item.id === scanId) || null;
  }

  try {
    const docRef = doc(db, "scans", scanId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (data.userId !== userId) return null;
      const carbonScore = data.carbonScore;
      return {
        id: docSnap.id,
        userId: data.userId,
        imageUrl: data.imageUrl,
        productName: data.productName,
        brand: data.brand,
        category: data.category,
        ingredients: data.ingredients || [],
        manufacturingLocation: data.manufacturingLocation || "Unknown",
        packagingType: data.packagingType || "Unknown",
        carbonScore,
        rawEmissions: data.rawEmissions || calculateFallbackEmissions(carbonScore),
        ecoTips: data.ecoTips || [],
        timestamp: data.timestamp?.seconds ? data.timestamp.seconds * 1000 : Date.now(),
      };
    }
    return null;
  } catch (error) {
    console.error("Error getting scan by ID from Firestore:", error);
    const list = await getScans(userId);
    return list.find((item) => item.id === scanId) || null;
  }
};

export const saveScan = async (userId: string, scanData: Omit<ScanItem, "id" | "userId" | "timestamp">): Promise<ScanItem> => {
  const newItem: ScanItem = {
    ...scanData,
    id: `scan-${Math.random().toString(36).substring(2, 11)}`,
    userId,
    timestamp: Date.now(),
  };

  if (isFirebaseMock || !db) {
    const currentList = await getScans(userId);
    const newList = [newItem, ...currentList];
    localStorage.setItem(`scans_${userId}`, JSON.stringify(newList));
    return newItem;
  }

  try {
    const scansRef = collection(db, "scans");
    const docRef = await addDoc(scansRef, {
      userId,
      imageUrl: newItem.imageUrl,
      productName: newItem.productName,
      brand: newItem.brand,
      category: newItem.category,
      ingredients: newItem.ingredients,
      manufacturingLocation: newItem.manufacturingLocation,
      packagingType: newItem.packagingType,
      carbonScore: newItem.carbonScore,
      rawEmissions: newItem.rawEmissions,
      ecoTips: newItem.ecoTips,
      timestamp: new Date(),
    });
    newItem.id = docRef.id;
    return newItem;
  } catch (error) {
    console.error("Error saving scan to Firestore, falling back to local storage:", error);
    const currentList = await getScans(userId);
    const newList = [newItem, ...currentList];
    localStorage.setItem(`scans_${userId}`, JSON.stringify(newList));
    return newItem;
  }
};
