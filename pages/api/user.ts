// /pages/api/user.ts
import { NextApiRequest, NextApiResponse } from "next";
import { db } from "../../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { uid } = req.query;

  if (!uid) return res.status(400).json({ error: "Missing UID" });

  const ref = doc(db, "users", uid as string);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    await setDoc(ref, {
      usage: 0,
      month: `${new Date().getFullYear()}-${new Date().getMonth() + 1}`,
      plan: "free",
    });
    return res.status(200).json({ created: true });
  }

  res.status(200).json(snap.data());
}
