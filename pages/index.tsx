"use client";

import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";

import { auth, db, googleProvider } from "@/lib/firebase";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, setDoc, updateDoc, arrayUnion } from "firebase/firestore";
import type { User } from "firebase/auth";

const tripMoodOptions = [
  "Romance",
  "Spiritual",
  "Nature",
  "Party",
  "Photography",
  "Local Culture",
];

export default function TravelPlanner() {
  const [user, setUser] = useState<User | null>(null);

  // Core form state
  const [destination, setDestination] = useState("");
  const [travelPersona, setTravelPersona] = useState("Solo");
  const [foodPersona, setFoodPersona] = useState("Vegan");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [wakeUpTime, setWakeUpTime] = useState("");
  const [sleepTime, setSleepTime] = useState("");
  const [workStartTime, setWorkStartTime] = useState("");
  const [workEndTime, setWorkEndTime] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [departureTime, setDepartureTime] = useState("");

  const [interests, setInterests] = useState<string[]>([]);
  const [selectedInterest, setSelectedInterest] = useState("");
  const [customInterest, setCustomInterest] = useState("");

  const [additionalNotes, setAdditionalNotes] = useState("");
  const [result, setResult] = useState("");

  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);

  // New hyper-personalization fields
  const [travelStyle, setTravelStyle] = useState<number>(5); // 1=Relaxation, 10=Adventure
  const [budgetLevel, setBudgetLevel] = useState<number>(2); // 1=Budget, 2=Mid, 3=Luxury
  const [foodAllergies, setFoodAllergies] = useState("");
  const [mustVisit, setMustVisit] = useState("");
  const [tripMood, setTripMood] = useState<string[]>([]);

  const resultRef = useRef<HTMLDivElement>(null);

  // --- Options ---
  const travelPersonaOptions = [
    "Solo Traveller",
    "Couple",
    "Elderly-Friendly",
    "Family-Friendly",
    "Adventure-Seeker",
    "Luxury Traveler",
    "Digital Nomad / Remote Worker",
  ];

  const foodPersonaOptions = [
    "Halal",
    "Vegan",
    "Vegetarian",
    "Meat Lover",
    "Gluten-Free",
    "Pescatarian",
    "Keto-Friendly",
    "Food Explorer",
  ];

  const interestOptions = ["Sightseeing", "Adventure", "Relaxation", "Food"];

  // --- Interests ---
  const addInterest = () => {
    const newInterest = customInterest || selectedInterest;
    if (newInterest && !interests.includes(newInterest)) {
      setInterests((prev) => [...prev, newInterest]);
      setCustomInterest("");
      setSelectedInterest("");
    }
  };

  // --- Trip Mood toggle ---
  const toggleMood = (mood: string) => {
    setTripMood((prev) =>
      prev.includes(mood) ? prev.filter((m) => m !== mood) : [...prev, mood]
    );
  };

  // --- Free tier tracking (no login required) ---
  const limitCheck = () => {
    if (typeof window === "undefined") return true;

    const FREE_LIMIT = 3;
    const month = new Date().toISOString().slice(0, 7); // YYYY-MM

    let usage = JSON.parse(localStorage.getItem("usage-limit") || "{}");

    if (!usage.month || usage.month !== month) {
      usage = { month, count: 1 };
    } else if (usage.count >= FREE_LIMIT) {
      alert("You've used all 3 free itineraries for this month.");
      return false;
    } else {
      usage.count += 1;
    }

    localStorage.setItem("usage-limit", JSON.stringify(usage));
    setRemaining(FREE_LIMIT - usage.count);
    return true;
  };

  useEffect(() => {
    const FREE_LIMIT = 3;
    const month = new Date().toISOString().slice(0, 7);
    const usage = JSON.parse(localStorage.getItem("usage-limit") || "{}");

    if (!usage.month || usage.month !== month) {
      setRemaining(FREE_LIMIT);
    } else {
      setRemaining(FREE_LIMIT - usage.count);
    }

    // Auth watcher
    const unsub = onAuthStateChanged(auth!, (u) => setUser(u));
    return () => unsub();
  }, []);

  const clean = (t: string) =>
    t.replace(/(\w)\n(\w)/g, "$1 $2").replace(/\n{2,}/g, "\n\n").trim();

  const generatePlan = async () => {
    if (!limitCheck()) return;

    setLoading(true);
    setResult("");

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination,
          travelPersona,
          foodPersona,
          startDate,
          endDate,
          wakeUpTime,
          sleepTime,
          workStartTime,
          workEndTime,
          arrivalTime,
          departureTime,
          interests,
          additionalNotes,
          travelStyle,
          budgetLevel,
          foodAllergies,
          mustVisit,
          tripMood,
        }),
      });

      const data = await res.json();
      setResult(clean(data.text));
    } catch (err) {
      console.error(err);
      setResult("Error generating itinerary.");
    } finally {
      setLoading(false);
    }
  };

  const savePlan = async () => {
    if (!user) {
      alert("Sign in to save itineraries.");
      return;
    }
    if (!result) {
      alert("Generate an itinerary first.");
      return;
    }

    await updateDoc(doc(db, "users", user.uid), {
      savedPlans: arrayUnion({
        created: new Date().toISOString(),
        destination,
        travelPersona,
        foodPersona,
        travelStyle,
        budgetLevel,
        tripMood,
        result,
      }),
    });

    alert("Itinerary saved!");
  };

  const login = async () => {
    try {
      const res = await signInWithPopup(auth!, googleProvider);
      await setDoc(
        doc(db, "users", res.user.uid),
        { savedPlans: [] },
        { merge: true }
      );
    } catch (e) {
      console.error("Google login failed:", e);
      alert("Google sign-in failed. Please try again.");
    }
  };

  const logout = async () => {
    try {
      await signOut(auth!);
      setUser(null);
    } catch (e) {
      console.error("Logout failed:", e);
      alert("Logout failed. Please try again.");
    }
  };

  const pdf = async () => {
    if (!resultRef.current) return;
    const html2pdf = (await import("html2pdf.js")).default;
    html2pdf().from(resultRef.current).save("itinerary.pdf");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Auth Bar */}
      <div className="flex justify-end mb-3">
        {!user ? (
          <button
            onClick={login}
            className="bg-black text-white px-3 py-1 rounded text-sm"
          >
            Sign in with Google
          </button>
        ) : (
          <button
            onClick={logout}
            className="bg-gray-200 px-3 py-1 rounded text-sm"
          >
            Logout ({user.email})
          </button>
        )}
      </div>

      <h1 className="text-3xl font-bold text-center my-5">
        Niche Travel Planner
      </h1>

      {/* FORM */}
      <div className="grid gap-4">
        {/* Destination */}
        <input
          className="border p-2 rounded"
          placeholder="Destination (e.g. Kyoto, Maui, Paris)"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        />

        {/* Personas */}
        <select
          className="border p-2 rounded"
          value={travelPersona}
          onChange={(e) => setTravelPersona(e.target.value)}
        >
          {travelPersonaOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>

        <select
          className="border p-2 rounded"
          value={foodPersona}
          onChange={(e) => setFoodPersona(e.target.value)}
        >
          {foodPersonaOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>

        {/* Dates */}
        <label className="text-sm text-gray-600">Travel Dates</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            className="border p-2 rounded"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <input
            type="date"
            className="border p-2 rounded"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        {/* Wake / Sleep */}
        <label className="text-sm text-gray-600">Wake / Sleep</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="time"
            className="border p-2 rounded"
            value={wakeUpTime}
            onChange={(e) => setWakeUpTime(e.target.value)}
          />
          <input
            type="time"
            className="border p-2 rounded"
            value={sleepTime}
            onChange={(e) => setSleepTime(e.target.value)}
          />
        </div>

        {/* Work hours */}
        <label className="text-sm text-gray-600">Work Hours (optional)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="time"
            className="border p-2 rounded"
            value={workStartTime}
            onChange={(e) => setWorkStartTime(e.target.value)}
          />
          <input
            type="time"
            className="border p-2 rounded"
            value={workEndTime}
            onChange={(e) => setWorkEndTime(e.target.value)}
          />
        </div>

        {/* Flights */}
        <label className="text-sm text-gray-600">Trip Times (optional)</label>
        <input
          type="time"
          className="border p-2 rounded"
          value={arrivalTime}
          onChange={(e) => setArrivalTime(e.target.value)}
          placeholder="Arrival time"
        />
        <input
          type="time"
          className="border p-2 rounded"
          value={departureTime}
          onChange={(e) => setDepartureTime(e.target.value)}
          placeholder="Departure time"
        />

        {/* Travel Style Slider */}
        <label className="text-sm text-gray-600">
          Travel Style:{" "}
          <span className="font-medium">
            {travelStyle <= 3
              ? "Very Relaxed"
              : travelStyle >= 8
              ? "Adventure-heavy"
              : "Balanced"}
          </span>
        </label>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">Relaxation</span>
          <input
            type="range"
            min={1}
            max={10}
            value={travelStyle}
            onChange={(e) => setTravelStyle(Number(e.target.value))}
            className="flex-1"
          />
          <span className="text-xs text-gray-500">Adventure</span>
        </div>

        {/* Budget Slider */}
        <label className="text-sm text-gray-600">
          Budget Level:{" "}
          <span className="font-medium">
            {budgetLevel === 1
              ? "Budget"
              : budgetLevel === 2
              ? "Mid-range"
              : "Luxury"}
          </span>
        </label>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">Budget</span>
          <input
            type="range"
            min={1}
            max={3}
            value={budgetLevel}
            onChange={(e) => setBudgetLevel(Number(e.target.value))}
            className="flex-1"
          />
          <span className="text-xs text-gray-500">Luxury</span>
        </div>

        {/* Food Allergies */}
        <label className="text-sm text-gray-600">Food Allergies</label>
        <input
          className="border p-2 rounded"
          placeholder="e.g. peanuts, shellfish, dairy..."
          value={foodAllergies}
          onChange={(e) => setFoodAllergies(e.target.value)}
        />

        {/* Must-Visit List */}
        <label className="text-sm text-gray-600">Must-Visit Spots</label>
        <textarea
          rows={2}
          className="border p-2 rounded w-full"
          placeholder="List any must-visit places, neighborhoods, or landmarks..."
          value={mustVisit}
          onChange={(e) => setMustVisit(e.target.value)}
        />

        {/* Interests */}
        <label className="text-sm text-gray-600">Interests</label>
        <div className="flex gap-2">
          <select
            className="border p-2 rounded"
            value={selectedInterest}
            onChange={(e) => setSelectedInterest(e.target.value)}
          >
            <option value="">Add interest...</option>
            {interestOptions.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            className="border p-2 rounded w-full"
            placeholder="Custom interest"
            value={customInterest}
            onChange={(e) => setCustomInterest(e.target.value)}
          />
          <button
            onClick={addInterest}
            className="bg-purple-600 px-3 text-white rounded"
          >
            +
          </button>
        </div>
        {interests.length > 0 && (
          <p className="text-xs text-gray-600">
            Interests: {interests.join(", ")}
          </p>
        )}

        {/* Trip Mood */}
        <label className="text-sm text-gray-600">Trip Mood</label>
        <div className="flex flex-wrap gap-2">
          {tripMoodOptions.map((mood) => {
            const active = tripMood.includes(mood);
            return (
              <button
                key={mood}
                type="button"
                onClick={() => toggleMood(mood)}
                className={`px-3 py-1 rounded-full text-xs border ${
                  active
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-700 border-gray-300"
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>

        {/* Notes */}
        <textarea
          rows={3}
          className="border p-2 rounded w-full"
          placeholder="Notes for AI (optional) - e.g. 'hate crowds', 'love sunrise hikes', 'no long drives'"
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
        />

        {/* Generate Button */}
        <button
          onClick={generatePlan}
          disabled={loading}
          className="bg-blue-600 text-white py-2 rounded disabled:opacity-50"
        >
          {loading ? "Generating..." : "Generate Itinerary"}
        </button>

        <p className="text-sm text-center">
          Free tier: {remaining} itineraries left this month
        </p>
      </div>

      {/* RESULT */}
      {result && (
        <>
          <div className="flex gap-3 mt-4">
            {user && (
              <button
                onClick={savePlan}
                className="bg-black text-white px-3 py-1 rounded text-sm"
              >
                Save Itinerary
              </button>
            )}
            <button
              onClick={pdf}
              className="bg-green-600 text-white px-3 py-1 rounded text-sm"
            >
              Download PDF
            </button>
          </div>

          <div
            ref={resultRef}
            className="p-4 bg-gray-50 border rounded mt-3 prose max-w-none"
          >
            <ReactMarkdown rehypePlugins={[rehypeRaw]}>
              {result}
            </ReactMarkdown>
          </div>
        </>
      )}
    </div>
  );
}









