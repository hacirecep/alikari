import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { auth } from './firebase'

export interface RegisterInfo {
  name: string
  phone: string
  address: string
  email: string
  password: string
}

export interface UserProfile {
  phone: string
  address: string
}

// Firebase Auth has no built-in phone/address fields, so they're kept locally per user.
const PROFILE_KEY = 'dernek.profiles'

function loadProfiles(): Record<string, UserProfile> {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, UserProfile>) : {}
  } catch {
    return {}
  }
}

function saveProfile(uid: string, profile: UserProfile) {
  const profiles = loadProfiles()
  profiles[uid] = profile
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles))
}

export function getProfile(uid: string): UserProfile | null {
  return loadProfiles()[uid] ?? null
}

export function subscribeToAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback)
}

export async function registerUser(info: RegisterInfo): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, info.email.trim(), info.password)
  await updateProfile(credential.user, { displayName: info.name.trim() })
  saveProfile(credential.user.uid, { phone: info.phone.trim(), address: info.address.trim() })
  return credential.user
}

export async function loginUser(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password)
  return credential.user
}

export function logoutUser(): Promise<void> {
  return signOut(auth)
}

export function resetPassword(email: string): Promise<void> {
  return sendPasswordResetEmail(auth, email.trim())
}
