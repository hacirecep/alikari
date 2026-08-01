import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from './firebase'
import type { Member, Payment } from './types'

const membersCol = collection(db, 'members')
const paymentsCol = collection(db, 'payments')

export function subscribeToMembers(accountEmail: string, callback: (members: Member[]) => void) {
  const q = query(membersCol, where('accountEmail', '==', accountEmail))
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Member, 'id'>) })))
  })
}

export function subscribeToPayments(accountEmail: string, callback: (payments: Payment[]) => void) {
  const q = query(paymentsCol, where('accountEmail', '==', accountEmail))
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) })))
  })
}

export function addMember(member: Omit<Member, 'id'>) {
  // document id = member name, instead of an auto-generated id
  return setDoc(doc(membersCol, member.name.trim()), member)
}

export function updateMember(id: string, patch: Partial<Omit<Member, 'id'>>) {
  return updateDoc(doc(membersCol, id), patch)
}

export function deleteMember(id: string) {
  return deleteDoc(doc(membersCol, id))
}

export function addPayment(payment: Omit<Payment, 'id'>) {
  return addDoc(paymentsCol, payment)
}

export function deletePayment(id: string) {
  return deleteDoc(doc(paymentsCol, id))
}
